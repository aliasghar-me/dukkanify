import { Global, Module } from "@nestjs/common";
import { MetricsService } from "./metrics.service";

/**
 * Global so any service can record a counter without threading the dependency
 * through every module boundary. Metrics are cross-cutting by nature — the same
 * reason PrismaModule is global.
 */
@Global()
@Module({
  providers: [MetricsService],
  exports: [MetricsService],
})
export class ObservabilityModule {}
