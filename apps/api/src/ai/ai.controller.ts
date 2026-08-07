import { Body, Controller, Post, Res, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Response } from "express";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { AiGenerationService } from "./ai-generation.service";
import { GenerateDto } from "./dto/generate.dto";
import { env } from "../common/config/env";

/**
 * Mounted at the root so the paths match the assessment spec literally:
 * POST /generate and POST /generate/stream.
 *
 * Both are authenticated *and* rate limited far more tightly than the rest of
 * the API. Generation is the only endpoint that costs real money per call, so
 * it is the one an abuser would target: without a cap, a loop of clicks becomes
 * an unbounded provider bill. The limit is keyed on the authenticated user
 * (see UserThrottlerGuard), so one account cannot spend more than its share
 * regardless of how many IPs or tabs it uses.
 */
@Controller()
@UseGuards(JwtAuthGuard)
@Throttle({ default: { limit: env().RATE_LIMIT_GENERATE_PER_MIN, ttl: 60_000 } })
export class AiController {
  constructor(private readonly generation: AiGenerationService) {}

  /** One-shot generation — returns a validated StoreDefinition (not persisted). */
  @Post("generate")
  async generate(@Body() dto: GenerateDto) {
    const store = await this.generation.generate(dto);
    return { store };
  }

  /**
   * Streaming generation over Server-Sent Events. Emits coarse progress
   * milestones followed by the final validated store. (Bonus: streaming.)
   */
  @Post("generate/stream")
  async generateStream(@Body() dto: GenerateDto, @Res() res: Response): Promise<void> {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    // Nginx buffers proxied responses by default, which would hold every
    // milestone until the stream closed and defeat the point of streaming.
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    // If the browser navigates away or the user hits Stop, keep generating no
    // further work than necessary: the generator is abandoned and the response
    // is already gone.
    let clientGone = false;
    res.on("close", () => {
      clientGone = true;
    });

    try {
      for await (const event of this.generation.generateStream(dto)) {
        if (clientGone) return;
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
    } catch {
      // generateStream converts its own failures into a terminal event, so this
      // only fires on a genuinely unexpected fault. Emit a final event anyway —
      // a stream that ends without one leaves the client spinner running.
      if (!clientGone) {
        res.write(
          `data: ${JSON.stringify({
            stage: "generation_failed",
            message: "Generation failed",
            code: "internal_error",
            error: "Something went wrong while generating your store.",
          })}\n\n`,
        );
      }
    } finally {
      if (!clientGone) res.end();
    }
  }
}
