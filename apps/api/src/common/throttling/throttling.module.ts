import { Logger, Module } from "@nestjs/common";
import { ThrottlerModule, ThrottlerStorage } from "@nestjs/throttler";
import { env } from "../config/env";
import { createRedisClient, RedisThrottlerStorage } from "./redis-throttler.storage";

/**
 * Rate-limit configuration and its storage, in one place.
 *
 * The storage is chosen at wire-up from `REDIS_URL`, exactly as the AI vendor
 * is chosen from `AI_PROVIDER`: everything downstream depends on the
 * `ThrottlerStorage` interface, so the guard, the decorators and every route
 * are identical either way.
 *
 * Leaving `REDIS_URL` unset keeps the library's in-process Map. That is correct
 * on one instance and wrong on several — each replica would keep its own
 * counters and enforce its own copy of the limit — so a production boot without
 * it warns rather than passing silently.
 */
@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [
        { name: "default", ttl: 60_000, limit: env().RATE_LIMIT_GLOBAL_PER_MIN },
      ],
      ...redisStorage(),
    }),
  ],
  exports: [ThrottlerModule],
})
export class ThrottlingModule {}

function redisStorage(): { storage?: ThrottlerStorage } {
  const config = env();
  const logger = new Logger("ThrottlingModule");

  if (!config.REDIS_URL) {
    const message =
      "REDIS_URL is not set — rate-limit counters are per-process. Correct on a " +
      "single instance; on N replicas every limit is effectively N times larger.";
    if (config.NODE_ENV === "production") logger.warn(message);
    else logger.debug(message);
    return {};
  }

  logger.log("Rate-limit counters are shared through Redis");
  return { storage: new RedisThrottlerStorage(createRedisClient(config.REDIS_URL)) };
}
