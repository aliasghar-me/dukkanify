import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { isAppError } from "./app-error";

/**
 * The single place where a thrown value becomes an HTTP response.
 *
 * Two guarantees it exists to provide:
 *
 *  1. **Every** error answers in one shape — `{ error: { code, message, … } }` —
 *     so the web client has exactly one error path to handle.
 *  2. Nothing internal escapes. Stack traces, Prisma messages (which embed table
 *     and column names) and provider payloads are logged, never serialised. An
 *     unrecognised failure becomes a flat 500 "Something went wrong" — the user
 *     never sees `TypeError: Cannot read properties of undefined`.
 */

interface ErrorBody {
  error: {
    /** Stable machine-readable code, e.g. "rate_limited". */
    code: string;
    /** Safe, human-readable summary. */
    message: string;
    /** Field-level validation issues, when the failure is a bad request. */
    details?: unknown;
    requestId?: string;
  };
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger("HttpException");

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { requestId?: string }>();
    const requestId = req.requestId;

    const { status, body, logContext } = this.translate(exception, requestId);

    // 5xx is our bug; 4xx is the caller's. Log accordingly so error dashboards
    // aren't drowned by expected validation failures.
    const summary = `${req.method} ${req.originalUrl} -> ${status} ${body.error.code}`;
    if (status >= 500) {
      this.logger.error(summary, this.stackOf(exception));
    } else {
      this.logger.warn(summary);
    }
    if (logContext) this.logger.debug(JSON.stringify(logContext));

    // The stream endpoint may already have flushed SSE headers; writing a JSON
    // body then would corrupt the stream, so just end it.
    if (res.headersSent) {
      res.end();
      return;
    }
    res.status(status).json(body);
  }

  private translate(
    exception: unknown,
    requestId?: string,
  ): { status: number; body: ErrorBody; logContext?: Record<string, unknown> } {
    // 1. Our own domain errors carry both the code and the intended status.
    if (isAppError(exception)) {
      return {
        status: exception.status,
        body: {
          error: {
            code: exception.kind,
            message: exception.publicMessage,
            requestId,
          },
        },
        logContext: exception.context,
      };
    }

    // 2. Nest/HTTP exceptions — including nestjs-zod's 400s and the throttler's
    //    429 — already know their status; we only normalise the envelope.
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      return {
        status,
        body: {
          error: {
            code: codeForStatus(status),
            message: messageOf(payload, exception.message),
            ...(status === HttpStatus.BAD_REQUEST ? { details: detailsOf(payload) } : {}),
            requestId,
          },
        },
      };
    }

    // 3. `http-errors`-shaped failures thrown by Express middleware before any
    //    Nest handler runs — most importantly body-parser's 413 for an oversized
    //    payload, and its 400 for malformed JSON. These are plain objects with a
    //    numeric `status`, not HttpExceptions, so without this they would land
    //    in the catch-all below and report a body-size limit as a server bug.
    const httpErrorStatus = statusOfHttpError(exception);
    if (httpErrorStatus) {
      return {
        status: httpErrorStatus,
        body: {
          error: {
            code: codeForStatus(httpErrorStatus),
            message:
              httpErrorStatus === HttpStatus.PAYLOAD_TOO_LARGE
                ? "That request was too large."
                : "The request could not be read.",
            requestId,
          },
        },
        logContext: { source: "express", status: httpErrorStatus },
      };
    }

    // 4. Prisma failures map onto real HTTP semantics. The raw message names
    //    tables and constraints, so it stays in the log.
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      const mapped = PRISMA_STATUS[exception.code];
      if (mapped) {
        return {
          status: mapped.status,
          body: { error: { code: mapped.code, message: mapped.message, requestId } },
          logContext: { prismaCode: exception.code, meta: exception.meta },
        };
      }
    }
    if (
      exception instanceof Prisma.PrismaClientInitializationError ||
      exception instanceof Prisma.PrismaClientRustPanicError
    ) {
      return {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        body: {
          error: {
            code: "database_unavailable",
            message: "The service is temporarily unavailable. Please try again.",
            requestId,
          },
        },
      };
    }

    // 5. Anything else is a bug. Say nothing useful to an attacker.
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: {
        error: {
          code: "internal_error",
          message: "Something went wrong. Please try again.",
          requestId,
        },
      },
    };
  }

  private stackOf(exception: unknown): string {
    if (exception instanceof Error) return exception.stack ?? exception.message;
    return String(exception);
  }
}

const PRISMA_STATUS: Record<string, { status: number; code: string; message: string }> = {
  // Unique constraint violation.
  P2002: {
    status: HttpStatus.CONFLICT,
    code: "conflict",
    message: "That record already exists.",
  },
  // Foreign key constraint failed.
  P2003: {
    status: HttpStatus.BAD_REQUEST,
    code: "validation_failed",
    message: "The request references a record that does not exist.",
  },
  // An operation failed because it depends on one or more records that were
  // required but not found.
  P2025: {
    status: HttpStatus.NOT_FOUND,
    code: "not_found",
    message: "Not found.",
  },
};

const STATUS_CODES: Record<number, string> = {
  400: "validation_failed",
  401: "unauthenticated",
  403: "forbidden",
  404: "not_found",
  409: "conflict",
  413: "payload_too_large",
  429: "rate_limited",
  503: "service_unavailable",
  504: "upstream_timeout",
};

/**
 * Recognises the `http-errors` shape used by Express middleware: a plain Error
 * carrying a client-facing `status`/`statusCode` and an `expose` flag. Only 4xx
 * values are honoured — a middleware reporting a 5xx is still a bug we should
 * not describe to the caller.
 */
function statusOfHttpError(exception: unknown): number | null {
  if (typeof exception !== "object" || exception === null) return null;
  const candidate = exception as { status?: unknown; statusCode?: unknown };
  const status =
    typeof candidate.status === "number"
      ? candidate.status
      : typeof candidate.statusCode === "number"
        ? candidate.statusCode
        : null;
  return status !== null && status >= 400 && status < 500 ? status : null;
}

function codeForStatus(status: number): string {
  return STATUS_CODES[status] ?? (status >= 500 ? "internal_error" : "request_failed");
}

function messageOf(payload: unknown, fallback: string): string {
  if (typeof payload === "string") return payload;
  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message: unknown }).message;
    if (typeof message === "string") return message;
    // Nest's ValidationPipe returns string[]; collapse it to one line.
    if (Array.isArray(message)) return message.join("; ");
  }
  return fallback;
}

function detailsOf(payload: unknown): unknown {
  if (payload && typeof payload === "object" && "errors" in payload) {
    return (payload as { errors: unknown }).errors;
  }
  return undefined;
}
