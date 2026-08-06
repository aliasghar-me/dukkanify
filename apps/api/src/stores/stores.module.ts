import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { StoresController } from "./stores.controller";
import { StoresService } from "./stores.service";
import { StoresRepository } from "./stores.repository";

@Module({
  imports: [AuthModule],
  controllers: [StoresController],
  providers: [StoresService, StoresRepository],
  exports: [StoresService],
})
export class StoresModule {}
