import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AiModule } from "../ai/ai.module";
import { StoresController } from "./stores.controller";
import { StoresService } from "./stores.service";
import { StoresRepository } from "./stores.repository";
import { StoreEventsService } from "./store-events.service";

/**
 * Depends on AiModule for section-level regeneration. The direction matters:
 * stores know about generation, generation knows nothing about stores — which
 * is what keeps the pipeline usable from a queue worker that never touches the
 * store tables, and keeps the two modules from becoming a cycle.
 */
@Module({
  imports: [AuthModule, AiModule],
  controllers: [StoresController],
  providers: [StoresService, StoresRepository, StoreEventsService],
  exports: [StoresService],
})
export class StoresModule {}
