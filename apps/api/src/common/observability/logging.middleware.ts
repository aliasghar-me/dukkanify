import { Injectable, Logger, NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { MetricsService } from "./metrics.service";
import type { RequestWithId } from "./request-id.middleware";

/**
 * One structured line per request: method, route, status, duration, request id.
 *
 * This is middleware rather than an interceptor on purpose. Nest runs guards
 * *before* interceptors, so an interceptor never sees a request rejected by the
 * auth guard or the rate limiter — exactly the requests you most want on a
 * dashboard. Middleware runs first and hooks the response's `finish` event, so
 * every request is recorded with its final status, including 401s, 429s and
 * unmatched 404s.
 *
 * It logs the *route template* (`/store/:id`) rather than the raw URL. That
 * keeps ids out of the log — which matters for privacy, and because it makes
 * latency aggregatable per endpoint instead of producing one series per store.
 * Query strings are dropped entirely; they are the usual place a token or an
 * email address accidentally ends up.
 */
@Injectable()
export class LoggingMiddleware implements NestMiddleware {
  private readonly logger = new Logger("Request");

  constructor(private readonly metrics: MetricsService) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const request = req as RequestWithId;
    const startedAt = request.startedAt ?? process.hrtime.bigint();

    res.once("finish", () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      const route = routeOf(request);
      this.metrics.observe(`http ${req.method} ${route}`, durationMs);
      this.logger.log(
        JSON.stringify({
          requestId: request.requestId,
          method: req.method,
          route,
          status: res.statusCode,
          durationMs: Math.round(durationMs),
        }),
      );
    });

    next();
  }
}

function routeOf(req: RequestWithId): string {
  const route = (req as unknown as { route?: { path?: string } }).route?.path;
  if (typeof route === "string" && route.length > 0) {
    return `${req.baseUrl ?? ""}${route}` || route;
  }
  // No matched route (a 404, or the request died in a guard before routing
  // metadata was attached) — fall back to the path without its query string.
  return req.originalUrl.split("?")[0] ?? req.originalUrl;
}
