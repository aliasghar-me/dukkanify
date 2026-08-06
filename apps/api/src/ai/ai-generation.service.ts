import { Inject, Injectable, Logger } from "@nestjs/common";
import {
  parseStoreDefinition,
  defaultCulturalContext,
  slugify,
  type GenerationInput,
  type StoreDefinition,
  type GenerationEvent,
} from "@dukkanify/core";
import { AI_PROVIDER, type AiProvider } from "./providers/ai-provider.interface";
import { PromptService } from "./prompt/prompt.service";

/**
 * The generation pipeline — the heart of the system.
 *
 *   prompt → provider → extract JSON → validate (Zod) → [repair once] → store
 *
 * The model's output is untrusted text. We never eval it, never render it as
 * markup — we parse it, validate it against the contract, and give it exactly
 * one chance to self-correct on failure. If it still fails, we throw rather than
 * persist a malformed store. That is the reliability guarantee the whole product
 * rests on.
 */
@Injectable()
export class AiGenerationService {
  private readonly logger = new Logger(AiGenerationService.name);

  constructor(
    @Inject(AI_PROVIDER) private readonly provider: AiProvider,
    private readonly prompts: PromptService,
  ) {}

  /** One-shot generation used by POST /ai/generate. */
  async generate(input: GenerationInput): Promise<StoreDefinition> {
    const ctx = defaultCulturalContext({
      locale: input.locale,
      currency: input.currency,
    });
    const system = this.prompts.buildSystemPrompt(ctx);

    // Attempt 1
    let raw = await this.provider.complete({
      system,
      user: this.prompts.buildUserPrompt(input),
      json: true,
    });
    let parsed = this.parse(raw);
    if (parsed.ok) return this.normalise(parsed.store, input);

    // Attempt 2 — a single repair pass with the concrete validation errors.
    this.logger.warn(`Generation failed validation, repairing: ${parsed.issues}`);
    raw = await this.provider.complete({
      system,
      user: this.prompts.buildRepairPrompt(raw, parsed.issues),
      json: true,
    });
    parsed = this.parse(raw);
    if (parsed.ok) return this.normalise(parsed.store, input);

    throw new Error(`AI output failed validation after repair: ${parsed.issues}`);
  }

  /**
   * Streaming variant used by POST /ai/generate/stream (SSE). Emits coarse
   * progress events so the UI can render "✓ Creating visual identity" steps.
   * We stream milestones, not raw tokens — the client renders the storefront
   * from the final validated object, so partial JSON is never shown.
   */
  async *generateStream(
    input: GenerationInput,
  ): AsyncGenerator<GenerationEvent> {
    yield { stage: "generation_started", message: "Understanding your request" };
    try {
      const store = await this.generate(input);
      yield { stage: "theme_generated", message: "Created a visual identity" };
      yield { stage: "categories_generated", message: "Curated product categories" };
      yield { stage: "products_generated", message: "Generated 8 products" };
      yield { stage: "pages_generated", message: "Built store pages" };
      yield { stage: "validating", message: "Validating the store" };
      yield {
        stage: "generation_completed",
        message: "Your store is ready",
        store,
      };
    } catch (err) {
      yield {
        stage: "generation_failed",
        message: "Generation failed",
        error: err instanceof Error ? err.message : "unknown error",
      };
    }
  }

  /** Extract a JSON object from the model text (tolerates stray fences/prose). */
  private parse(
    raw: string,
  ):
    | { ok: true; store: StoreDefinition }
    | { ok: false; issues: string } {
    const json = this.extractJson(raw);
    if (json === null) return { ok: false, issues: "no JSON object found in output" };
    const result = parseStoreDefinition(json);
    if (result.ok) return { ok: true, store: result.store };
    const issues = result.issues
      .map((i) => `${i.path.join(".") || "<root>"}: ${i.message}`)
      .join("; ");
    return { ok: false, issues };
  }

  private extractJson(raw: string): unknown {
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
    const candidate = fenced?.[1] ?? raw;
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) return null;
    try {
      return JSON.parse(candidate.slice(start, end + 1));
    } catch {
      return null;
    }
  }

  /** Final safety net: enforce the requested locale/currency and a slug. */
  private normalise(store: StoreDefinition, input: GenerationInput): StoreDefinition {
    return {
      ...store,
      slug: slugify(store.slug || store.name),
      locale: input.locale,
      currency: input.currency,
      direction: input.locale === "ar-AE" ? "rtl" : "ltr",
    };
  }
}
