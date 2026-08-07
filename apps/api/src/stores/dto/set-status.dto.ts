import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import { STORE_STATUSES } from "@dukkanify/core";

/**
 * PATCH /store/:id/status body. Publishing is a deliberate, separate action from
 * saving content: a save must never silently change whether a store is live, and
 * publishing must never require re-sending the whole definition.
 */
export const SetStatusSchema = z.object({
  status: z.enum(STORE_STATUSES),
});

export class SetStatusDto extends createZodDto(SetStatusSchema) {}
