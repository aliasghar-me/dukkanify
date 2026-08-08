import { Injectable } from "@nestjs/common";
import { parseStoreDefinition } from "@dukkanify/core";
import type { StoreDefinition, StoreStatus } from "@dukkanify/core";
import { StoresRepository } from "./stores.repository";
import {
  PublishedStoreNotFoundError,
  StoreNotFoundError,
  StoreVersionInvalidError,
  StoreVersionNotFoundError,
} from "./stores.errors";
import { MetricsService } from "../common/observability/metrics.service";

/**
 * Store use cases. Holds the ownership rules and nothing about HTTP or SQL:
 * queries live in StoresRepository, status codes live in the exception filter.
 */
@Injectable()
export class StoresService {
  constructor(
    private readonly repo: StoresRepository,
    private readonly metrics: MetricsService,
  ) {}

  list(ownerId: string) {
    return this.repo.listForOwner(ownerId);
  }

  /**
   * Fetch a store the caller owns.
   *
   * Authorization is a *query predicate*, not a post-fetch check: the owner id
   * is part of the WHERE clause, so there is no window in which another
   * tenant's row exists in memory and could be logged, serialised, or returned
   * by a later refactor. The owner id itself comes from the verified JWT, never
   * from the request body or a path parameter.
   */
  async getOwned(id: string, ownerId: string) {
    const store = await this.repo.findByIdForOwner(id, ownerId);
    if (!store) throw new StoreNotFoundError(id, ownerId, "missing");
    return store;
  }

  /** Slugs of every published store (used for static generation). */
  async publishedSlugs(): Promise<string[]> {
    const rows = await this.repo.publishedSlugs();
    return rows.map((r) => r.slug);
  }

  /** Public storefront by slug (published stores only). */
  async getPublic(slug: string) {
    const store = await this.repo.findBySlugPublished(slug);
    if (!store) throw new PublishedStoreNotFoundError(slug);
    return store;
  }

  async save(params: {
    ownerId: string;
    storeId?: string;
    label: string;
    def: StoreDefinition;
  }) {
    // Updating an existing store requires ownership. Answering "not found"
    // rather than "forbidden" keeps id enumeration from confirming which
    // stores exist — see stores.errors.ts.
    if (params.storeId) {
      const existing = await this.repo.findByIdForOwner(params.storeId, params.ownerId);
      if (!existing) {
        throw new StoreNotFoundError(params.storeId, params.ownerId, "not_owned");
      }
    }

    const id = await this.repo.save(params);
    this.metrics.increment(params.storeId ? "store_saved" : "store_created");
    return this.getOwned(id, params.ownerId);
  }

  /** Version history for a store the caller owns, newest first. */
  async listVersions(storeId: string, ownerId: string) {
    await this.getOwned(storeId, ownerId);
    return this.repo.listVersions(storeId);
  }

  /**
   * Restores a previous version by writing a NEW one.
   *
   * History is append-only: restoring version 2 over version 5 produces version
   * 6 with version 2's content, so the state you restored *from* is still there
   * to go back to. A destructive restore would make undo a one-way door.
   *
   * The snapshot is re-validated on the way out — see StoreVersionInvalidError.
   */
  async restoreVersion(storeId: string, ownerId: string, version: number) {
    await this.getOwned(storeId, ownerId);

    const snapshot = await this.repo.findVersion(storeId, version);
    if (!snapshot) throw new StoreVersionNotFoundError(storeId, version);

    const parsed = parseStoreDefinition(snapshot.snapshot);
    if (!parsed.ok) {
      const issues = parsed.issues
        .map((i) => `${i.path.join(".") || "<root>"}: ${i.message}`)
        .join("; ");
      throw new StoreVersionInvalidError(storeId, version, issues);
    }

    await this.repo.save({
      ownerId,
      storeId,
      label: `Restored version ${version}`,
      def: parsed.store,
    });
    this.metrics.increment("store_saved");
    return this.getOwned(storeId, ownerId);
  }

  /**
   * Publish or unpublish. Kept separate from `save` so persisting an edit can
   * never accidentally take a store live (or off it), and so publishing doesn't
   * require re-uploading the whole definition.
   */
  async setStatus(id: string, ownerId: string, status: StoreStatus) {
    await this.getOwned(id, ownerId); // 404s for a store the caller doesn't own
    await this.repo.setStatus(id, status);
    if (status === "published") this.metrics.increment("store_published");
    return this.getOwned(id, ownerId);
  }
}
