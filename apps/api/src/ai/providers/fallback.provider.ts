import { Logger } from "@nestjs/common";
import type { AiCompletionRequest, AiProvider } from "./ai-provider.interface";
import { AiInvalidOutputError } from "../ai.errors";
import { isAppError } from "../../common/errors/app-error";

/**
 * Tries providers in order until one answers.
 *
 * This is the payoff for the AiProvider boundary: a vendor outage degrades to a
 * slower request on a second vendor instead of an incident, and the pipeline
 * above it cannot tell the difference — it still awaits one `Promise<string>`.
 *
 * What it deliberately does NOT do is retry a provider that answered. Only
 * *availability* failures (unreachable, timed out, rate-limited, refused) move
 * to the next provider. If a model replies with unusable content, that is the
 * generation pipeline's problem and it has its own single repair pass; failing
 * over on bad content would multiply one prompt into N vendor bills for a
 * request that is unlikely to succeed anywhere.
 */
export class FallbackProvider implements AiProvider {
  readonly name: string;
  private readonly logger = new Logger(FallbackProvider.name);

  constructor(private readonly providers: readonly AiProvider[]) {
    if (providers.length === 0) {
      throw new Error("FallbackProvider requires at least one provider");
    }
    this.name = providers.map((p) => p.name).join("→");
  }

  async complete(req: AiCompletionRequest): Promise<string> {
    let lastError: unknown;

    for (const [index, provider] of this.providers.entries()) {
      try {
        return await provider.complete(req);
      } catch (error) {
        // Content failures are not availability failures — see the class note.
        if (error instanceof AiInvalidOutputError) throw error;

        lastError = error;
        const isLast = index === this.providers.length - 1;
        if (isLast) break;

        this.logger.warn(
          `Provider "${provider.name}" unavailable (${
            isAppError(error) ? error.kind : "unknown"
          }); falling back to "${this.providers[index + 1]?.name}"`,
        );
      }
    }

    // Every provider failed. The last error is already a domain error carrying a
    // safe public message, so it is rethrown rather than wrapped again.
    throw lastError;
  }
}
