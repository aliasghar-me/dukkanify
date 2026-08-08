import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Response } from "express";
import { SkipThrottle, Throttle } from "@nestjs/throttler";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/jwt.strategy";
import { StoresService } from "./stores.service";
import { StoreEventsService } from "./store-events.service";
import { ListStoresDto } from "./dto/list-stores.dto";
import { RegenerateSectionDto } from "./dto/regenerate-section.dto";
import { SaveStoreDto } from "./dto/save-store.dto";
import { env } from "../common/config/env";
import { SetStatusDto } from "./dto/set-status.dto";

@Controller("store")
export class StoresController {
  constructor(
    private readonly stores: StoresService,
    private readonly events: StoreEventsService,
  ) {}

  /** One page of the caller's stores (dashboard), newest first. */
  @Get()
  @UseGuards(JwtAuthGuard)
  list(@CurrentUser() user: AuthUser, @Query() query: ListStoresDto) {
    return this.stores.list(user.id, { limit: query.limit, cursor: query.cursor });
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
      expectedUpdatedAt: dto.expectedUpdatedAt,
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

  /**
   * Regenerate one section of an owned store.
   *
   * Throttled like `/generate` rather than like the rest of `/store`: it is the
   * other endpoint that spends money per call, and the generous store budget
   * would let a loop here run up a provider bill.
   */
  @Post(":id/sections/:sectionId/regenerate")
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: env().RATE_LIMIT_GENERATE_PER_MIN, ttl: 60_000 } })
  regenerateSection(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Param("sectionId") sectionId: string,
    @Body() dto: RegenerateSectionDto,
  ) {
    return this.stores.regenerateSection({
      storeId: id,
      ownerId: user.id,
      sectionId,
      instruction: dto.instruction,
    });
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

  /**
   * Live change notifications for one owned store, over SSE.
   *
   * Ownership is checked once, at connection time — the stream carries no store
   * data precisely because that check cannot be repeated on a connection that
   * may stay open for hours. Each event says only "this store moved"; the
   * client re-fetches through the normal, re-authorised route.
   *
   * `@SkipThrottle` because one long-lived connection is not a burst, and the
   * global limiter would otherwise count a reconnecting client as an abuser.
   */
  @Get(":id/events")
  @UseGuards(JwtAuthGuard)
  @SkipThrottle()
  async streamEvents(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Res() res: Response,
  ): Promise<void> {
    await this.stores.getOwned(id, user.id); // 404s before a stream is opened

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    // Nginx buffers proxied responses by default, which would hold every event
    // until the stream closed and defeat the point entirely.
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    const unsubscribe = this.events.subscribe(id, (event) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    });
    this.events.logSubscription(id);

    // Proxies and load balancers close idle connections; a comment line is the
    // SSE no-op that keeps one alive without the client seeing an event.
    const heartbeat = setInterval(() => res.write(": keep-alive\n\n"), 25_000);

    res.on("close", () => {
      clearInterval(heartbeat);
      // Without this the listener — and the closure holding this response —
      // survives for the life of the process. One leak per closed tab.
      unsubscribe();
      res.end();
    });
  }

  /** Public storefront by slug — no auth (published stores only). */
  @Get("public/:slug")
  getPublic(@Param("slug") slug: string) {
    return this.stores.getPublic(slug);
  }
}
