import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/jwt.strategy";
import { StoresService } from "./stores.service";
import { SaveStoreDto } from "./dto/save-store.dto";
import { SetStatusDto } from "./dto/set-status.dto";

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

  /** Version history for an owned store, newest first. */
  @Get(":id/versions")
  @UseGuards(JwtAuthGuard)
  listVersions(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.stores.listVersions(id, user.id);
  }

  /**
   * Restore a previous version. Appends a new version rather than rewinding, so
   * the state being restored over remains recoverable.
   *
   * `ParseIntPipe` keeps a non-numeric segment from reaching the query layer as
   * NaN, which Prisma would reject with a 500 instead of a 400.
   */
  @Post(":id/versions/:version/restore")
  @UseGuards(JwtAuthGuard)
  restoreVersion(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Param("version", ParseIntPipe) version: number,
  ) {
    return this.stores.restoreVersion(id, user.id, version);
  }

  /** Publish or unpublish an owned store. */
  @Patch(":id/status")
  @UseGuards(JwtAuthGuard)
  setStatus(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: SetStatusDto,
  ) {
    return this.stores.setStatus(id, user.id, dto.status);
  }

  // Declared before "public/:slug" so the literal segment wins the match.
  /** Published slugs — lets Next.js statically generate the public storefronts. */
  @Get("public/slugs")
  publishedSlugs() {
    return this.stores.publishedSlugs();
  }

  /** Public storefront by slug — no auth (published stores only). */
  @Get("public/:slug")
  getPublic(@Param("slug") slug: string) {
    return this.stores.getPublic(slug);
  }
}
