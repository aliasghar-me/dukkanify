import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { StoreDefinition } from "@dukkanify/core";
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
}
