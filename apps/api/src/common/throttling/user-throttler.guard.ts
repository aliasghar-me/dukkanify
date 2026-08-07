import { ExecutionContext, Inject, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import {
  ThrottlerGuard,
  ThrottlerModuleOptions,
  ThrottlerStorage,
  getOptionsToken,
  getStorageToken,
  type ThrottlerLimitDetail,
} from "@nestjs/throttler";
import { MetricsService } from "../observability/metrics.service";
import { SESSION_COOKIE } from "../config/session";

/**
 * Rate limiting keyed on the authenticated user, falling back to client IP.
 *
 * Why not just IP: everyone behind one office NAT or mobile carrier shares an
 * address, so an IP-only limit either throttles innocent users or is set so high
 * it protects nothing. Why not just `req.user`: this guard is global, so it runs
 * *before* the route's `JwtAuthGuard` and `req.user` is still undefined. So we
 * verify the session cookie ourselves — an HMAC check, microseconds — and key on
 * the subject claim. An unauthenticated or forged cookie silently falls through
 * to the IP bucket rather than erroring; rejecting bad credentials is the auth
 * guard's job, not the rate limiter's.
 */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  constructor(
    @Inject(getOptionsToken()) options: ThrottlerModuleOptions,
    @Inject(getStorageToken()) storageService: ThrottlerStorage,
    reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly metrics: MetricsService,
  ) {
    super(options, storageService, reflector);
  }

  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    const userId = this.userIdFromCookie(req);
    if (userId) return `user:${userId}`;

    // `req.ips` is populated only when a trust-proxy setting is configured; it
    // holds the X-Forwarded-For chain with the client first.
    const ips = req.ips;
    const forwarded = Array.isArray(ips) && ips.length > 0 ? String(ips[0]) : null;
    return `ip:${forwarded ?? String(req.ip ?? "unknown")}`;
  }

  /** Replaces the library's "ThrottlerException: Too Many Requests". */
  protected override errorMessage =
    "You're sending requests too quickly. Please wait a moment and try again.";

  protected override async throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    this.metrics.increment("rate_limit_exceeded");
    return super.throwThrottlingException(context, detail);
  }

  private userIdFromCookie(req: Record<string, unknown>): string | null {
    const cookies = req.cookies as Record<string, string> | undefined;
    const token = cookies?.[SESSION_COOKIE];
    if (!token) return null;
    try {
      const payload = this.jwt.verify<{ sub?: string }>(token);
      return typeof payload.sub === "string" ? payload.sub : null;
    } catch {
      return null;
    }
  }
}
