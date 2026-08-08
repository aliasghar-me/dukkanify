import { describe, it, expect, vi } from "vitest";
import type Redis from "ioredis";
import { RedisThrottlerStorage } from "./redis-throttler.storage";
import { renderPrometheus } from "../observability/prometheus";
import { MetricsService } from "../observability/metrics.service";

/** A Redis whose `eval` returns a scripted [hits, ttlMs] pair. */
function redisReturning(hits: number, ttlMs: number) {
  const evalFn = vi.fn(async (..._args: unknown[]): Promise<[number, number]> => [
    hits,
    ttlMs,
  ]);
  return { redis: { eval: evalFn } as unknown as Redis, evalFn };
}

describe("RedisThrottlerStorage", () => {
  it("counts a request under the limit as allowed", async () => {
    const { redis } = redisReturning(3, 42_000);
    const storage = new RedisThrottlerStorage(redis);

    const record = await storage.increment("user-1", 60_000, 5, 0, "default");

    expect(record.totalHits).toBe(3);
    expect(record.isBlocked).toBe(false);
    // Seconds, not milliseconds — the header the guard sets is Retry-After.
    expect(record.timeToExpire).toBe(42);
  });

  it("blocks the request that exceeds the limit, not the one that reaches it", async () => {
    const { redis: atLimit } = redisReturning(5, 10_000);
    const { redis: overLimit } = redisReturning(6, 10_000);

    const reachedIt = await new RedisThrottlerStorage(atLimit).increment(
      "user-1",
      60_000,
      5,
      0,
      "default",
    );
    const exceededIt = await new RedisThrottlerStorage(overLimit).increment(
      "user-1",
      60_000,
      5,
      0,
      "default",
    );

    // An off-by-one here either gives away a free request or refuses the last
    // one the merchant was told they had.
    expect(reachedIt.isBlocked).toBe(false);
    expect(exceededIt.isBlocked).toBe(true);
  });

  it("namespaces the key by throttler, so /generate has its own budget", async () => {
    const { redis, evalFn } = redisReturning(1, 60_000);
    const storage = new RedisThrottlerStorage(redis);

    await storage.increment("user-1", 60_000, 5, 0, "default");

    // Sharing one counter would let a burst of cheap reads consume the
    // expensive endpoint's allowance.
    expect(evalFn).toHaveBeenCalledWith(
      expect.stringContaining("INCR"),
      1,
      "throttle:default:user-1",
      60_000,
    );
  });

  it("increments and reads the TTL in one atomic script", async () => {
    const { redis, evalFn } = redisReturning(1, 60_000);
    await new RedisThrottlerStorage(redis).increment("user-1", 60_000, 5, 0, "default");

    // Separate round trips would let two concurrent requests both observe "1"
    // and both pass a limit of one.
    const script = evalFn.mock.calls[0]![0] as string;
    expect(script).toMatch(/INCR/);
    expect(script).toMatch(/PEXPIRE/);
    expect(script).toMatch(/PTTL/);
  });

  it("fails open when Redis is unreachable", async () => {
    const redis = {
      eval: vi.fn(async () => {
        throw new Error("ECONNREFUSED");
      }),
    } as unknown as Redis;

    const record = await new RedisThrottlerStorage(redis).increment(
      "user-1",
      60_000,
      5,
      0,
      "default",
    );

    // Failing closed would turn a cache outage into a total outage, including
    // for endpoints that cost nothing to serve. Rate limiting is a cost control,
    // not an authorisation boundary.
    expect(record.isBlocked).toBe(false);
    expect(record.totalHits).toBe(1);
  });

  it("never reports a negative time to expire", async () => {
    // Redis answers -1 for a key with no TTL and -2 for one that is already gone.
    const { redis } = redisReturning(1, -2);

    const record = await new RedisThrottlerStorage(redis).increment(
      "user-1",
      60_000,
      5,
      0,
      "default",
    );

    expect(record.timeToExpire).toBe(0);
  });
});

describe("Prometheus exposition", () => {
  it("emits a typed counter per metric", () => {
    const metrics = new MetricsService();
    metrics.increment("generation_completed");
    metrics.increment("generation_completed");

    const body = renderPrometheus(metrics.snapshot());

    expect(body).toContain("# TYPE dukkanify_generation_completed_total counter");
    expect(body).toContain("dukkanify_generation_completed_total 2");
  });

  it("emits latency quantiles as a summary", () => {
    const metrics = new MetricsService();
    metrics.observe("ai generation", 100);
    metrics.observe("ai generation", 200);

    const body = renderPrometheus(metrics.snapshot());

    // The histogram name has a space in it; Prometheus metric names may not.
    expect(body).toContain("# TYPE dukkanify_ai_generation_duration_ms summary");
    expect(body).toMatch(/dukkanify_ai_generation_duration_ms\{quantile="0\.95"\} \d+/);
    expect(body).toContain("dukkanify_ai_generation_duration_ms_count 2");
  });

  it("produces a body a scraper will accept", () => {
    const body = renderPrometheus(new MetricsService().snapshot());

    // Every line is a comment or a sample, and the body ends with a newline.
    expect(body.endsWith("\n")).toBe(true);
    for (const line of body.trimEnd().split("\n")) {
      expect(line).toMatch(/^(#|[a-zA-Z_:][a-zA-Z0-9_:]*)/);
    }
  });
});
