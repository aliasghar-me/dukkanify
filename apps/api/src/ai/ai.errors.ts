import { AppError } from "../common/errors/app-error";

/**
 * Failure modes of the generation pipeline, named.
 *
 * The distinction matters to the caller: "the model gave us nonsense twice"
 * (retry may help, the prompt may need work) is a different situation from
 * "the provider is down" (retry later) or "we ran out of quota" (back off).
 * Collapsing all three into a 500 — the default in most demos — makes the
 * client unable to do anything sensible and makes the logs useless.
 */

/** The model's output failed contract validation, including after one repair. */
export class AiInvalidOutputError extends AppError {
  constructor(issues: string, attempts: number) {
    super(
      "ai_invalid_output",
      "The AI could not produce a valid store for that prompt. Try rephrasing it with more detail about the products and style you want.",
      { context: { issues, attempts } },
    );
  }
}

/** The provider refused, errored, or was unreachable. */
export class AiProviderUnavailableError extends AppError {
  constructor(provider: string, cause: unknown) {
    super(
      "upstream_unavailable",
      "The AI service is temporarily unavailable. Please try again in a moment.",
      { context: { provider }, cause },
    );
  }
}

/** The provider did not answer inside the configured budget. */
export class AiTimeoutError extends AppError {
  constructor(provider: string, timeoutMs: number) {
    super(
      "upstream_timeout",
      "Generating your store took too long. Please try again — a shorter prompt usually helps.",
      { context: { provider, timeoutMs } },
    );
  }
}

/**
 * The provider rate-limited us — its quota, not the caller's.
 *
 * Deliberately a different kind from `rate_limited`, which the throttler raises
 * when a merchant exceeds their own budget. Both are 429, but conflating them
 * tells a merchant on their first generation of the day that they are going too
 * fast; they wait a minute and hit the same wall, because the limit was never
 * theirs. Distinct kinds also keep the two apart in logs and metrics.
 */
export class AiRateLimitedError extends AppError {
  constructor(provider: string, retryAfterSeconds?: number) {
    super(
      "upstream_rate_limited",
      "The AI service is busy right now. Please try again shortly.",
      { context: { provider, retryAfterSeconds } },
    );
  }
}
