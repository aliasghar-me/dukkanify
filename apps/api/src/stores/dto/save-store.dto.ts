import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import { StoreDefinitionSchema } from "@dukkanify/core";

/**
 * POST /store body: a validated StoreDefinition plus an optional storeId (to
 * update an existing store instead of creating a new one) and a version label.
 * Because we reuse the contract, the API rejects a malformed store with a 400
 * before any DB work happens.
 */
export const SaveStoreSchema = z.object({
  storeId: z.string().optional(),
  label: z.string().min(1).max(80).default("Update"),
  store: StoreDefinitionSchema,
});

export class SaveStoreDto extends createZodDto(SaveStoreSchema) {}
