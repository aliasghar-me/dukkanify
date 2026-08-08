import { createZodDto } from "nestjs-zod";
import { z } from "zod";

/**
 * POST /store/:id/sections/:sectionId/regenerate body.
 *
 * The instruction is optional: "make this better" is a legitimate request, and
 * the prompt supplies a sensible default. Bounded because it is merchant text
 * heading for a paid model call.
 */
export const RegenerateSectionSchema = z.object({
  instruction: z.string().trim().min(1).max(500).optional(),
});

export class RegenerateSectionDto extends createZodDto(RegenerateSectionSchema) {}
