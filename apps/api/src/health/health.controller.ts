import { Controller, Get, Header, ServiceUnavailableException } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import { PrismaService } from "../common/prisma/prisma.service";
import { MetricsService } from "../common/observability/metrics.service";
import { renderPrometheus } from "../common/observability/prometheus";
import { env } from "../common/config/env";

/**
 * Liveness, readiness and metrics.
 *
 * `/health` is liveness only — it must not touch the database, or a brief DB
 * blip would make an orchestrator kill healthy API pods. `/health/ready` is the
 * one that checks dependencies and is what a load balancer should gate traffic
 * on. Both are exempt from rate limiting so probes can run at whatever
 * frequency the platform wants.
 */
@Controller("health")
@SkipThrottle()
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: MetricsService,
  ) {}

  @Get()
  live(): { status: "ok"; uptimeSeconds: number } {
    return {
      status: "ok",
      uptimeSeconds: Math.round(process.uptime()),
    };
  }

  @Get("ready")
  async ready(): Promise<{ status: "ok"; database: "up"; aiProvider: string }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      // The underlying driver message names the host and credentials shape, so
      // it is logged by the exception filter and never returned.
      throw new ServiceUnavailableException("Database is not reachable");
    }
    return { status: "ok", database: "up", aiProvider: env().AI_PROVIDER };
  }

  /**
   * Counters and latency percentiles for the current process. Kept unauthenticated
   * because it exposes no store, user or prompt data — only aggregate numbers.
   */
  @Get("metrics")
  metricsSnapshot() {
    return this.metrics.snapshot();
  }

  /**
   * The same numbers in Prometheus' text exposition format, for a scraper.
   *
   * Separate from the JSON above rather than replacing it: the JSON is what a
   * human curls during a demo, and the exposition format is what a machine
   * parses. Neither is a good substitute for the other.
   */
  @Get("metrics/prometheus")
  @Header("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
  prometheusMetrics(): string {
    return renderPrometheus(this.metrics.snapshot());
  }
}
