import { Body, Controller, Post, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { AiGenerationService } from "./ai-generation.service";
import { GenerateDto } from "./dto/generate.dto";

// Mounted at the root so the paths match the assessment spec literally:
// POST /generate and POST /generate/stream.
@Controller()
@UseGuards(JwtAuthGuard) // generation is an authenticated action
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
  async generateStream(@Body() dto: GenerateDto, @Res() res: Response) {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    for await (const event of this.generation.generateStream(dto)) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }
    res.end();
  }
}
