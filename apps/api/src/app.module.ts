import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { ThrottlerModule } from "@nestjs/throttler";
import { PrismaModule } from "./common/prisma/prisma.module";
import { ObservabilityModule } from "./common/observability/observability.module";
import { LoggingMiddleware } from "./common/observability/logging.middleware";
import { RequestIdMiddleware } from "./common/observability/request-id.middleware";
import { AllExceptionsFilter } from "./common/errors/all-exceptions.filter";
import { UserThrottlerGuard } from "./common/throttling/user-throttler.guard";
import { validateEnv, env } from "./common/config/env";
import { AuthModule } from "./auth/auth.module";
import { AiModule } from "./ai/ai.module";
import { StoresModule } from "./stores/stores.module";
import { HealthModule } from "./health/health.module";

/**
 * Cross-cutting concerns are registered here as APP_* providers rather than in
 * `main.ts`, so they participate in dependency injection (the throttler guard
 * needs JwtService and MetricsService; the interceptor needs MetricsService)
 * and so they are present in `Test.createTestingModule` too — an e2e test
 * exercises the same filter and guards production does.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot([
      {
        name: "default",
        ttl: 60_000,
        limit: env().RATE_LIMIT_GLOBAL_PER_MIN,
      },
    ]),
    ObservabilityModule,
    PrismaModule,
    AuthModule,
    AiModule,
    StoresModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    // Global, so a route that forgets to opt in is still protected. Endpoints
    // relax or tighten it with @Throttle / @SkipThrottle.
    { provide: APP_GUARD, useClass: UserThrottlerGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Order matters: the request id must exist before anything tries to log it.
    consumer.apply(RequestIdMiddleware, LoggingMiddleware).forRoutes("*");
  }
}
