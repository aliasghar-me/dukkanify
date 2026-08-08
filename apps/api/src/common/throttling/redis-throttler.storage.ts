import { Injectable, Logger } from "@nestjs/common";
import type { OnModuleDestroy } from "@nestjs/common";
import type { ThrottlerStorage } from "@nestjs/throttler";
import type { ThrottlerStorageRecord } from "@nestjs/throttler/dist/throttler-storage-record.interface";
import Redis from "ioredis";

/**
 * Shared rate-limit state, so the budget is per *user* rather than per user per
 * instance.
 *
 * The default storage is a Map in the process. Behind two replicas that quietly
 * doubles every limit, and behind ten it decuples them — which matters most for
 * `/generate`, where the limit exists to bound a provider bill.
 *
 * ## Why a Lua script
 *
 * The counter has to be incremented and its TTL read as one atomic step. Done
 * as separate round trips, two concurrent requests can both see "1" and both
 * pass a limit of 1. Redis runs a script atomically, so the increment, the
 * first-hit expiry and the block decision cannot interleave.
 *
 * ## Failure policy: fail open
 *
 * If Redis is unreachable the guard allows the request. That is a deliberate
 * trade: the alternative — failing closed — turns a cache outage into a total
 * outage of every endpoint, including the ones that cost nothing to serve.
 * Rate limiting is a cost and abuse control, not an authorisation boundary,
 * so it is not the thing to take the site down to preserve.
 */
const INCREMENT_SCRIPT = `
  local hits = redis.call('INCR', KEYS[1])
  if hits == 1 then
    redis.call('PEXPIRE', KEYS[1], ARGV[1])
  end
  local ttl = redis.call('PTTL', KEYS[1])
  return { hits, ttl }
`;

@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage, OnModuleDestroy {
  private readonly logger = new Logger(RedisThrottlerStorage.name);
  /** Set once the first command fails, so the log says it once, not per request. */
  private degraded = false;

  constructor(private readonly redis: Redis) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const namespaced = `throttle:${throttlerName}:${key}`;

    try {
      const [hits, ttlMs] = (await this.redis.eval(
        INCREMENT_SCRIPT,
        1,
        namespaced,
        ttl,
      )) as [number, number];

      if (this.degraded) {
        this.logger.log("Redis rate-limit storage recovered");
        this.degraded = false;
      }

      const isBlocked = hits > limit;
      return {
        totalHits: hits,
        timeToExpire: Math.ceil(Math.max(ttlMs, 0) / 1000),
        isBlocked,
        // This storage expires the counter rather than holding a separate block
        // key, so a blocked caller is released when the window rolls over.
        timeToBlockExpire: isBlocked
          ? Math.ceil(Math.max(ttlMs, 0) / 1000)
          : Math.ceil(blockDuration / 1000),
      };
    } catch (error) {
      if (!this.degraded) {
        this.degraded = true;
        this.logger.error(
          "Redis rate-limit storage unavailable — allowing requests through",
          error instanceof Error ? error.message : String(error),
        );
      }
      // Fail open. `totalHits: 1` is what an unlimited first request looks like.
      return {
        totalHits: 1,
        timeToExpire: Math.ceil(ttl / 1000),
        isBlocked: false,
        timeToBlockExpire: 0,
      };
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => undefined);
  }
}

/**
 * Connect lazily and never queue: a request must not sit waiting on a
 * reconnect, because the point of the fail-open policy is that a Redis outage
 * costs nothing in latency either.
 */
export function createRedisClient(url: string): Redis {
  return new Redis(url, {
    lazyConnect: false,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
  });
}
