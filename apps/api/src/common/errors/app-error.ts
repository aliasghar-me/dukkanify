/**
 * Framework-free domain errors.
 *
 * Services throw these; the HTTP layer (AllExceptionsFilter) is the only place
 * that knows what status code each one becomes. That keeps business logic free
 * of `HttpException` imports — the same services would work behind a queue
 * worker or a gRPC handler — while still guaranteeing the API never answers
 * "500" for a failure it actually understands.
 */

export type AppErrorKind =
  | "validation_failed"
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "rate_limited"
  | "upstream_rate_limited"
  | "ai_invalid_output"
  | "upstream_unavailable"
  | "upstream_timeout";

/** Stable machine-readable codes clients can branch on. */
export const APP_ERROR_STATUS: Record<AppErrorKind, number> = {
  validation_failed: 400,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  // Also 429 — the caller should still back off — but a distinct code so the
  // client can say "the AI service is busy" rather than "you are too fast".
  upstream_rate_limited: 429,
  // The request was well-formed and authorised; the model's answer was not
  // usable. 422 says "we understood you, the upstream content was unprocessable"
  // — which is exactly the situation, and is retryable by the client.
  ai_invalid_output: 422,
  upstream_unavailable: 503,
  upstream_timeout: 504,
};

export class AppError extends Error {
  readonly kind: AppErrorKind;
  /** Safe to show a user. Never contains provider payloads or secrets. */
  readonly publicMessage: string;
  /** Diagnostic context for logs only — never serialised into a response. */
  readonly context?: Record<string, unknown>;

  constructor(
    kind: AppErrorKind,
    publicMessage: string,
    options?: { context?: Record<string, unknown>; cause?: unknown },
  ) {
    super(publicMessage);
    this.name = new.target.name;
    this.kind = kind;
    this.publicMessage = publicMessage;
    this.context = options?.context;
    if (options?.cause !== undefined) this.cause = options.cause;
  }

  get status(): number {
    return APP_ERROR_STATUS[this.kind];
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}
