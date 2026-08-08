import { createZodDto } from "nestjs-zod";
import { z } from "zod";

/** Page size ceiling. A caller asking for more gets a 400, not a full table scan. */
export const STORE_PAGE_SIZE_MAX = 50;
export const STORE_PAGE_SIZE_DEFAULT = 20;

/**
 * GET /store query. `limit` is coerced because query strings are always strings,
 * and capped because an unbounded list is a denial-of-service vector the moment
 * one account has thousands of stores.
 */
export const ListStoresSchema = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(STORE_PAGE_SIZE_MAX)
    .default(STORE_PAGE_SIZE_DEFAULT),
  cursor: z.string().min(1).optional(),
});

export class ListStoresDto extends createZodDto(ListStoresSchema) {}
