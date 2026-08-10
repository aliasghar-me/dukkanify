import { Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { languageOf, parseStoreDefinition, pick } from "@dukkanify/core";
import type { SectionDef, StoreDefinition, StoreStatus } from "@dukkanify/core";
import { StoresRepository } from "./stores.repository";
import { AiGenerationService } from "../ai/ai-generation.service";
import { toStoreDefinition } from "./store-mapper";
import { StoreEventsService, type StoreEventKind } from "./store-events.service";
import {
  PublishedStoreNotFoundError,
  SectionNotFoundError,
  StoreNotFoundError,
  StoreVersionInvalidError,
  StoreVersionNotFoundError,
} from "./stores.errors";
import { MetricsService } from "../common/observability/metrics.service";
import { decodeStoreCursor } from "./store-cursor";

/**
 * Store use cases. Holds the ownership rules and nothing about HTTP or SQL:
 * queries live in StoresRepository, status codes live in the exception filter.
 */
@Injectable()
export class StoresService {
  constructor(
    private readonly repo: StoresRepository,
    private readonly metrics: MetricsService,
    private readonly ai: AiGenerationService,
    private readonly events: StoreEventsService,
  ) {}

  /**
   * Tell any open client that this store moved, and to what version. Never
   * carries store data — see StoreEventsService for why.
   */
  private announce(kind: StoreEventKind, store: { id: string; updatedAt: Date }): void {
    this.events.publish({
      kind,
      storeId: store.id,
      updatedAt: store.updatedAt.toISOString(),
    });
  }

  /**
   * One page of the caller's stores. `cursor` is decoded here rather than in the
   * repository so an unparseable token fails as a domain error (→ 400) before
   * any query runs.
   */
  async list(ownerId: string, page: { limit: number; cursor?: string }) {
    return this.repo.listForOwner(ownerId, {
      limit: page.limit,
      cursor: page.cursor ? decodeStoreCursor(page.cursor) : undefined,
    });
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
    /** ISO-8601 `updatedAt` the client last saw; see StoreStaleError. */
    expectedUpdatedAt?: string;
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

    const id = await this.repo.save({
      ownerId: params.ownerId,
      storeId: params.storeId,
      label: params.label,
      def: params.def,
      expectedUpdatedAt: params.expectedUpdatedAt
        ? new Date(params.expectedUpdatedAt)
        : undefined,
    });
    this.metrics.increment(params.storeId ? "store_saved" : "store_created");
    const saved = await this.getOwned(id, params.ownerId);
    this.announce("store_updated", saved);
    return saved;
  }

  /**
   * Regenerate one section in place.
   *
   * The builder could always re-run a whole generation; that throws away every
   * edit the merchant has made and costs a full store's worth of tokens to
   * change one headline. This path re-prompts for a single section, validates
   * it against that variant of the contract, and writes it as an ordinary
   * version — so it is undoable exactly like any other edit.
   */
  async regenerateSection(params: {
    storeId: string;
    ownerId: string;
    sectionId: string;
    instruction?: string;
  }) {
    const store = await this.getOwned(params.storeId, params.ownerId);

    const location = locateSection(store, params.sectionId);
    if (!location) {
      throw new SectionNotFoundError(params.storeId, params.sectionId);
    }

    // Validated on the way out of the database: a store whose rows no longer
    // satisfy the contract cannot produce a restorable snapshot, and finding
    // that out *before* spending tokens is the cheap order to do it in.
    const definition = toStoreDefinition(store, params.storeId);
    const page = definition.pages[location.pageIndex];
    const current = page?.sections[location.sectionIndex];
    if (!page || !current) {
      throw new SectionNotFoundError(params.storeId, params.sectionId);
    }

    const section = await this.ai.regenerateSection({
      current,
      // Narrowed to the store's own language because these are *context* for
      // the model, not copy it will emit. Handing the prompt a `{en, ar}`
      // object where it expects a name would spend tokens teaching it to
      // ignore a shape it is not being asked to produce here.
      storeName: pick(definition.name, languageOf(definition.locale)),
      storeDescription: pick(definition.description, languageOf(definition.locale)),
      locale: definition.locale,
      currency: definition.currency,
      instruction: params.instruction,
    });

    await this.repo.replaceSection({
      sectionId: params.sectionId,
      content: section as unknown as Prisma.InputJsonValue,
      storeId: params.storeId,
      label: `Regenerated ${section.type} section`,
      snapshot: withSection(definition, location, section),
    });

    // Counted in AiGenerationService, where the started/completed/failed triad
    // lives for both generation paths — counting it again here would make the
    // dashboard's success rate depend on which layer you asked.
    const updated = await this.getOwned(params.storeId, params.ownerId);
    this.announce("store_updated", updated);
    return updated;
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
    const updated = await this.getOwned(id, ownerId);
    this.announce("store_status_changed", updated);
    return updated;
  }
}

interface SectionLocation {
  pageIndex: number;
  sectionIndex: number;
}

/**
 * Find a section's position by database id.
 *
 * Position, not identity, is what the definition is addressed by — the
 * definition has no ids in it, because ids are a persistence concern the
 * contract deliberately does not carry.
 */
function locateSection(
  store: { pages: Array<{ sections: Array<{ id: string }> }> },
  sectionId: string,
): SectionLocation | null {
  for (const [pageIndex, page] of store.pages.entries()) {
    const sectionIndex = page.sections.findIndex((s) => s.id === sectionId);
    if (sectionIndex !== -1) return { pageIndex, sectionIndex };
  }
  return null;
}

/** Immutable replacement of one section, for the version snapshot. */
function withSection(
  definition: StoreDefinition,
  at: SectionLocation,
  section: SectionDef,
): StoreDefinition {
  return {
    ...definition,
    pages: definition.pages.map((page, pi) =>
      pi !== at.pageIndex
        ? page
        : {
            ...page,
            sections: page.sections.map((s, si) =>
              si === at.sectionIndex ? section : s,
            ),
          },
    ),
  };
}
