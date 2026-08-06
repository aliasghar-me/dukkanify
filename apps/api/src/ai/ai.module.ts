import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AiController } from "./ai.controller";
import { AiGenerationService } from "./ai-generation.service";
import { PromptService } from "./prompt/prompt.service";
import { AI_PROVIDER } from "./providers/ai-provider.interface";
import { AnthropicProvider } from "./providers/anthropic.provider";
import { MockProvider } from "./providers/mock.provider";

/**
 * The AI provider is selected at wire-up time from AI_PROVIDER env. The rest of
 * the module depends only on the AiProvider interface (AI_PROVIDER token), so
 * swapping vendors — or falling back to the deterministic mock — is a one-line
 * change with no impact on the pipeline, controller or persistence layers.
 */
@Module({
  imports: [AuthModule],
  controllers: [AiController],
  providers: [
    AiGenerationService,
    PromptService,
    AnthropicProvider,
    MockProvider,
    {
      provide: AI_PROVIDER,
      inject: [AnthropicProvider, MockProvider],
      useFactory: (anthropic: AnthropicProvider, mock: MockProvider) => {
        const choice = (process.env.AI_PROVIDER ?? "mock").toLowerCase();
        return choice === "anthropic" ? anthropic : mock;
      },
    },
  ],
  exports: [AiGenerationService],
})
export class AiModule {}
