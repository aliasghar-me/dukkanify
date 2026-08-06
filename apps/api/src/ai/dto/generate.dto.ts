import { createZodDto } from "nestjs-zod";
import { GenerationInputSchema } from "@dukkanify/core";

/**
 * Request DTO derived directly from the shared contract, so the HTTP boundary
 * validates with the exact same rules the domain uses. `nestjs-zod` turns Zod
 * issues into 400 responses automatically.
 */
export class GenerateDto extends createZodDto(GenerationInputSchema) {}
