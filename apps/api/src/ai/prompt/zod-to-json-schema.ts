import { zodToJsonSchema as convert } from "zod-to-json-schema";
import type { ZodTypeAny } from "zod";

/**
 * Thin wrapper so the rest of the code depends on our own module boundary
 * rather than the third-party package directly.
 *
 * The cast collapses the library's generic return type. `StoreDefinitionSchema`
 * is deep enough — a discriminated union of six section shapes, nested three
 * levels inside pages, behind a `superRefine` — that inferring the JSON-schema
 * type from it exceeds TypeScript's instantiation depth (TS2589). We only ever
 * serialise the result into the prompt, so `unknown` is the honest type anyway.
 */
const convertOpaque = convert as unknown as (
  schema: ZodTypeAny,
  options: { target: "jsonSchema7"; $refStrategy: "none" },
) => unknown;

export function zodToJsonSchema(schema: ZodTypeAny): unknown {
  return convertOpaque(schema, { target: "jsonSchema7", $refStrategy: "none" });
}
