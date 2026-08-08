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
  /**
   * The `updatedAt` the client last saw, as an ISO-8601 string.
   *
   * Optional so a first save (and a restore, which has no client state to be
   * stale against) still works. When present it is a precondition: the write is
   * refused with a 409 if the stored row has moved on, which is what stops two
   * open tabs from silently overwriting each other. Omitting it on an update is
   * an explicit "overwrite whatever is there".
   */
  expectedUpdatedAt: z.string().datetime().optional(),
  store: StoreDefinitionSchema,
});

export class SaveStoreDto extends createZodDto(SaveStoreSchema) {}
