import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/jwt.strategy";
import { StoresService } from "./stores.service";
import { SaveStoreDto } from "./dto/save-store.dto";

@Controller("store")
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  /** List the caller's stores (dashboard). */
  @Get()
  @UseGuards(JwtAuthGuard)
  list(@CurrentUser() user: AuthUser) {
    return this.stores.list(user.id);
  }

  /** Persist a generated/edited store; returns the saved store. */
  @Post()
  @UseGuards(JwtAuthGuard)
  save(@CurrentUser() user: AuthUser, @Body() dto: SaveStoreDto) {
    return this.stores.save({
      ownerId: user.id,
      storeId: dto.storeId,
      label: dto.label,
      def: dto.store,
    });
  }

  /** Fetch one of the caller's stores by id (owner-scoped). */
  @Get(":id")
  @UseGuards(JwtAuthGuard)
  get(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.stores.getOwned(id, user.id);
  }

  /** Public storefront by slug — no auth (published stores only). */
  @Get("public/:slug")
  getPublic(@Param("slug") slug: string) {
    return this.stores.getPublic(slug);
  }
}
