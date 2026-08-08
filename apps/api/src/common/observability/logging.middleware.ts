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
      const template = routeTemplate(request);
      // Two different labels on purpose — see the note on `routeTemplate`.
      // The metric key must have bounded cardinality; the log line should still
      // say which path was actually requested.
      this.metrics.observe(`http ${req.method} ${template ?? UNMATCHED}`, durationMs);
      this.logger.log(
        JSON.stringify({
          requestId: request.requestId,
          method: req.method,
          route: template ?? loggablePath(request),
          status: res.statusCode,
          durationMs: Math.round(durationMs),
        }),
      );
    });

    next();
  }
}

/** The single metric bucket every unrouted request shares. */
const UNMATCHED = "unmatched";

/**
 * The matched route *template* (`/store/:id`), or null when nothing matched —
 * a 404, or a request that died in a guard before routing metadata was attached.
 *
 * Null is not filled in with the request path, because the caller uses this as a
 * metric key and `MetricsService` caps samples per key but never the number of
 * keys. Echoing raw URLs would let any scanner probing `/wp-admin`, `/.env` and
 * random UUIDs grow that map until the process OOMs, and inflate the
 * deliberately unauthenticated `/health/metrics` body with every path it tried.
 */
function routeTemplate(req: RequestWithId): string | null {
  const route = (req as unknown as { route?: { path?: string } }).route?.path;
  if (typeof route === "string" && route.length > 0) {
    return `${req.baseUrl ?? ""}${route}` || route;
  }
  return null;
}

/**
 * The requested path for the log line only — never for a metric key.
 *
 * Losing the path entirely would make 404s undiagnosable ("something 404'd" is
 * not an incident report), so it is kept here, minus the query string and
 * truncated, since an attacker controls its length and it ends up in log output.
 */
function loggablePath(req: RequestWithId): string {
  const path = req.originalUrl.split("?")[0] ?? req.originalUrl;
  return path.length > 120 ? `${path.slice(0, 120)}…` : path;
}
