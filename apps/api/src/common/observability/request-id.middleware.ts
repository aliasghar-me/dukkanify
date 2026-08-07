import { Injectable, NestMiddleware } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

export interface RequestWithId extends Request {
  requestId: string;
  /** High-resolution start time, used by the logging interceptor. */
  startedAt: bigint;
}

/**
 * Stamps every request with a correlation id, echoed back as `x-request-id`.
 *
 * This is what makes a user-reported failure debuggable: the id appears in the
 * error envelope the client received *and* on every log line for that request,
 * so "it broke at 14:03" becomes a single grep. An inbound `x-request-id` is
 * honoured so the id survives a proxy hop, but it is length-capped and
 * sanitised — it ends up in log output, and log injection is a real bug class.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const inbound = req.headers["x-request-id"];
    const candidate = Array.isArray(inbound) ? inbound[0] : inbound;
    const requestId = sanitiseId(candidate) ?? randomUUID();

    (req as RequestWithId).requestId = requestId;
    (req as RequestWithId).startedAt = process.hrtime.bigint();
    res.setHeader("x-request-id", requestId);
    next();
  }
}

function sanitiseId(value: string | undefined): string | null {
  if (!value) return null;
  const cleaned = value.replace(/[^A-Za-z0-9._-]/g, "").slice(0, 64);
  return cleaned.length > 0 ? cleaned : null;
}
