import { zodToJsonSchema as convert } from "zod-to-json-schema";
import type { ZodTypeAny } from "zod";

/**
 * Thin wrapper so the rest of the code depends on our own module boundary
 * rather than the third-party package directly.
 */
export function zodToJsonSchema(schema: ZodTypeAny): unknown {
  return convert(schema, { target: "jsonSchema7", $refStrategy: "none" });
}
