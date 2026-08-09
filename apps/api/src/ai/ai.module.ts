import { Logger, Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AiController } from "./ai.controller";
import { AiGenerationService } from "./ai-generation.service";
import { PromptService } from "./prompt/prompt.service";
import { ImageSearchService } from "./images/image-search.service";
import { AI_PROVIDER, type AiProvider } from "./providers/ai-provider.interface";
import { AnthropicProvider } from "./providers/anthropic.provider";
import { OpenAiProvider } from "./providers/openai.provider";
import { GeminiProvider } from "./providers/gemini.provider";
import { MockProvider } from "./providers/mock.provider";
import { FallbackProvider } from "./providers/fallback.provider";
import { env } from "../common/config/env";

/**
 * Vendor selection happens once, here, at wire-up.
 *
 * Everything downstream is injected the `AI_PROVIDER` token and sees only the
 * `AiProvider` interface, so adding a vendor is a file plus a row in this
 * factory — the pipeline, prompt, controller, persistence and client are
 * untouched. `AI_FALLBACK_PROVIDER` composes two of them into a chain, which is
 * what turns the abstraction from a diagram into a working availability story.
 */
@Module({
  imports: [AuthModule],
  controllers: [AiController],
  providers: [
    ImageSearchService,
    AiGenerationService,
    PromptService,
    AnthropicProvider,
    OpenAiProvider,
    GeminiProvider,
    MockProvider,
    {
      provide: AI_PROVIDER,
      inject: [AnthropicProvider, OpenAiProvider, GeminiProvider, MockProvider],
      useFactory: (
        anthropic: AnthropicProvider,
        openai: OpenAiProvider,
        gemini: GeminiProvider,
        mock: MockProvider,
      ): AiProvider => {
        const config = env();
        const byName: Record<string, AiProvider> = {
          anthropic,
          openai,
          gemini,
          mock,
        };

        const primary = byName[config.AI_PROVIDER] ?? mock;
        const fallback = config.AI_FALLBACK_PROVIDER
          ? byName[config.AI_FALLBACK_PROVIDER]
          : undefined;

        // A chain of one is just the provider; don't pay for a wrapper.
        if (!fallback || fallback === primary) return primary;

        new Logger("AiModule").log(
          `AI provider chain: ${primary.name} → ${fallback.name}`,
        );
        return new FallbackProvider([primary, fallback]);
      },
    },
  ],
  exports: [AiGenerationService],
})
export class AiModule {}
