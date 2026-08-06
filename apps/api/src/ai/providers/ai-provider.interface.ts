/**
 * Vendor-agnostic boundary. The rest of the system depends on this interface,
 * never on a concrete SDK. Swapping Anthropic for OpenAI/Gemini — or adding a
 * fallback chain — is a provider change, not an architecture change.
 */
export const AI_PROVIDER = Symbol("AI_PROVIDER");

export interface AiCompletionRequest {
  system: string;
  user: string;
  /** Ask the provider to bias toward valid JSON. */
  json: boolean;
}

export interface AiProvider {
  readonly name: string;
  /** Returns the raw text completion. Parsing/validation happens upstream. */
  complete(req: AiCompletionRequest): Promise<string>;
}
