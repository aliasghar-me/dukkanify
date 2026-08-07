import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { StoreDefinition, StoreStatus } from "@dukkanify/core";
import { StoresRepository } from "./stores.repository";

@Injectable()
export class StoresService {
  constructor(private readonly repo: StoresRepository) {}

  list(ownerId: string) {
    return this.repo.listForOwner(ownerId);
  }

  /**
   * Fetch a store the caller owns. Authorization is derived from the verified
   * user id, never from the request — so user A cannot read user B's store by
   * guessing its id (returns 404, not another tenant's data).
   */
  async getOwned(id: string, ownerId: string) {
    const store = await this.repo.findByIdForOwner(id, ownerId);
    if (!store) throw new NotFoundException("Store not found");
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
    if (!store) throw new NotFoundException("Store not found");
    return store;
  }

  async save(params: {
    ownerId: string;
    storeId?: string;
    label: string;
    def: StoreDefinition;
  }) {
    // Updating an existing store requires ownership.
    if (params.storeId) {
      const existing = await this.repo.findByIdForOwner(params.storeId, params.ownerId);
      if (!existing) throw new ForbiddenException("Not your store");
    }
    const id = await this.repo.save(params);
    return this.getOwned(id, params.ownerId);
  }

  /**
   * Publish or unpublish. Kept separate from `save` so persisting an edit can
   * never accidentally take a store live (or off it), and so publishing doesn't
   * require re-uploading the whole definition.
   */
  async setStatus(id: string, ownerId: string, status: StoreStatus) {
    await this.getOwned(id, ownerId); // 404s for a store the caller doesn't own
    await this.repo.setStatus(id, status);
    return this.getOwned(id, ownerId);
  }
}
