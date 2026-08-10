import { Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import {
  pick,
  slugify,
  toLocalizedText,
  type LocalizedText,
  type StoreDefinition,
  type StoreStatus,
} from "@dukkanify/core";
import { PrismaService } from "../common/prisma/prisma.service";
import { encodeStoreCursor, type StoreCursor } from "./store-cursor";
import { StoreStaleError } from "./stores.errors";

/** Dashboard row: enough to render a card, without pulling pages or products. */
export interface StoreListItem {
  id: string;
  /**
   * Localized, and resolved by the *reader* rather than here. The dashboard
   * shows this list in the merchant's interface language, while a storefront
   * shows the store's own — one column cannot pre-decide both.
   */
  name: LocalizedText;
  slug: string;
  status: string;
  updatedAt: Date;
}

/**
 * Data-access boundary for stores. The service depends on this abstraction, not
 * on Prisma directly, which keeps business logic free of query details and makes
 * the persistence strategy swappable.
 */
@Injectable()
export class StoresRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByIdForOwner(id: string, ownerId: string) {
    return this.prisma.store.findFirst({
      where: { id, ownerId },
      include: {
        products: { orderBy: { order: "asc" } },
        pages: {
          include: { sections: { orderBy: { order: "asc" } } },
          orderBy: { order: "asc" },
        },
        // Versions are deliberately NOT included. This query is the response
        // body of GET /store/:id, POST /store, PATCH /store/:id/status and
        // restore, and each snapshot is a whole StoreDefinition — after a few
        // dozen saves that is megabytes of payload on every builder open and
        // every click of Save, none of which the client reads. History is its
        // own endpoint (`listVersions`), which returns metadata without
        // snapshots.
      },
    });
  }

  findBySlugPublished(slug: string) {
    return this.prisma.store.findFirst({
      where: { slug, status: "published" },
      include: {
        products: { orderBy: { order: "asc" } },
        pages: {
          include: { sections: { orderBy: { order: "asc" } } },
          orderBy: { order: "asc" },
        },
      },
    });
  }

  /**
   * One page of the caller's stores, newest-first.
   *
   * Fetches `limit + 1` rows and returns at most `limit`: the extra row is how
   * we know whether a next page exists without a second `count(*)` over the
   * whole table. It is dropped before the result leaves this method.
   */
  async listForOwner(
    ownerId: string,
    page: { limit: number; cursor?: StoreCursor },
  ): Promise<{ items: StoreListItem[]; nextCursor: string | null }> {
    const rows = await this.prisma.store.findMany({
      where: {
        ownerId,
        // Keyset predicate for `ORDER BY updatedAt DESC, id DESC`: strictly older,
        // or the same instant with a lower id.
        ...(page.cursor
          ? {
              OR: [
                { updatedAt: { lt: page.cursor.updatedAt } },
                { updatedAt: page.cursor.updatedAt, id: { lt: page.cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: page.limit + 1,
      select: { id: true, name: true, slug: true, updatedAt: true, status: true },
    });

    // Narrowed after the cursor is computed, so pagination still keys off the
    // raw rows. `name` is JSONB and arrives as unknown JSON; the slug stands in
    // when a row's name cannot be read, which keeps one bad row from costing
    // the merchant the rest of the list.
    const items: StoreListItem[] = rows
      .slice(0, page.limit)
      .map((row) => ({ ...row, name: toLocalizedText(row.name, row.slug) }));
    const last = rows[items.length - 1];
    const nextCursor =
      rows.length > page.limit && last
        ? encodeStoreCursor({ updatedAt: last.updatedAt, id: last.id })
        : null;

    return { items, nextCursor };
  }

  /**
   * Create or fully replace a store's content from a validated StoreDefinition,
   * and append an immutable version snapshot — all in one transaction so a store
   * is never left half-written.
   */
  async save(params: {
    ownerId: string;
    storeId?: string;
    label: string;
    def: StoreDefinition;
    expectedUpdatedAt?: Date;
  }): Promise<string> {
    const { ownerId, storeId, label, def, expectedUpdatedAt } = params;

    return this.prisma.$transaction(async (tx) => {
      const uniqueSlug = await this.ensureUniqueSlug(
        tx,
        slugify(def.slug || pick(def.name, "en")),
        storeId,
      );

      const store = storeId
        ? await this.updateStore(tx, storeId, def, uniqueSlug, expectedUpdatedAt)
        : await tx.store.create({
            data: { ...this.storeData(def, uniqueSlug), ownerId },
          });

      // Replace child rows (products + pages/sections) wholesale.
      await tx.product.deleteMany({ where: { storeId: store.id } });
      await tx.page.deleteMany({ where: { storeId: store.id } });

      await tx.product.createMany({
        data: def.products.map((p, i) => ({
          storeId: store.id,
          name: p.name,
          description: p.description,
          priceMinor: p.priceMinor,
          currency: def.currency,
          category: p.category,
          imageSeed: p.imageSeed,
          imageUrl: p.imageUrl ?? null,
          order: i,
        })),
      });

      for (const [pi, page] of def.pages.entries()) {
        await tx.page.create({
          data: {
            storeId: store.id,
            type: page.type,
            title: page.title,
            slug: page.slug,
            order: pi,
            sections: {
              create: page.sections.map((s, si) => ({
                type: s.type,
                order: si,
                content: s as unknown as Prisma.InputJsonValue,
              })),
            },
          },
        });
      }

      const last = await tx.storeVersion.findFirst({
        where: { storeId: store.id },
        orderBy: { version: "desc" },
        select: { version: true },
      });
      await tx.storeVersion.create({
        data: {
          storeId: store.id,
          version: (last?.version ?? 0) + 1,
          label,
          snapshot: def as unknown as Prisma.InputJsonValue,
        },
      });

      return store.id;
    });
  }

  /** One section of an owned store, with the page and store it belongs to. */
  findSection(storeId: string, sectionId: string) {
    return this.prisma.section.findFirst({
      // Scoped through the relation rather than by id alone: a section id from
      // another tenant's store must not resolve here.
      where: { id: sectionId, page: { storeId } },
      select: { id: true, type: true, content: true },
    });
  }

  /**
   * Replace one section's content and append a version snapshot, atomically.
   *
   * The snapshot is passed in rather than rebuilt here: the caller already
   * validated the post-update definition, and a version nobody could restore is
   * worse than no version at all.
   */
  async replaceSection(params: {
    sectionId: string;
    content: Prisma.InputJsonValue;
    storeId: string;
    label: string;
    snapshot: StoreDefinition;
  }): Promise<void> {
    const { sectionId, content, storeId, label, snapshot } = params;

    await this.prisma.$transaction(async (tx) => {
      await tx.section.update({ where: { id: sectionId }, data: { content } });
      // Touch the parent so the optimistic-concurrency token moves: an open
      // builder tab holding the old `updatedAt` must not silently overwrite
      // this regeneration on its next save.
      await tx.store.update({ where: { id: storeId }, data: { updatedAt: new Date() } });

      const last = await tx.storeVersion.findFirst({
        where: { storeId },
        orderBy: { version: "desc" },
        select: { version: true },
      });
      await tx.storeVersion.create({
        data: {
          storeId,
          version: (last?.version ?? 0) + 1,
          label,
          snapshot: snapshot as unknown as Prisma.InputJsonValue,
        },
      });
    });
  }

  setStatus(id: string, status: StoreStatus) {
    return this.prisma.store.update({ where: { id }, data: { status } });
  }

  /**
   * Version metadata, newest first. Deliberately omits `snapshot`: a history
   * list needs labels and timestamps, not N copies of a whole store definition.
   */
  listVersions(storeId: string) {
    return this.prisma.storeVersion.findMany({
      where: { storeId },
      orderBy: { version: "desc" },
      select: { version: true, label: true, createdAt: true },
    });
  }

  findVersion(storeId: string, version: number) {
    return this.prisma.storeVersion.findUnique({
      where: { storeId_version: { storeId, version } },
      select: { version: true, label: true, snapshot: true },
    });
  }

  /**
   * Update the store row, honouring an optimistic-concurrency precondition.
   *
   * The precondition is expressed as part of the UPDATE's WHERE clause rather
   * than as a read-then-write. A `SELECT updatedAt` followed by an `UPDATE`
   * would still race under Postgres' default READ COMMITTED isolation: both
   * transactions can read the same timestamp and both conclude they are current.
   * `updateMany` takes the row lock and re-evaluates the predicate against the
   * locked row, so exactly one of two concurrent savers can match — and the
   * loser gets a 409 instead of quietly winning.
   */
  private async updateStore(
    tx: Prisma.TransactionClient,
    storeId: string,
    def: StoreDefinition,
    slug: string,
    expectedUpdatedAt?: Date,
  ) {
    const data = this.storeData(def, slug);

    if (!expectedUpdatedAt) {
      return tx.store.update({ where: { id: storeId }, data });
    }

    const { count } = await tx.store.updateMany({
      where: { id: storeId, updatedAt: expectedUpdatedAt },
      data,
    });
    if (count === 0) throw new StoreStaleError(storeId, expectedUpdatedAt);

    return tx.store.findUniqueOrThrow({ where: { id: storeId } });
  }

  private storeData(def: StoreDefinition, slug: string) {
    return {
      name: def.name,
      slug,
      description: def.description,
      theme: def.theme as unknown as Prisma.InputJsonValue,
      locale: def.locale,
      direction: def.direction,
      currency: def.currency,
    };
  }

  private async ensureUniqueSlug(
    tx: Prisma.TransactionClient,
    base: string,
    ignoreId?: string,
  ): Promise<string> {
    let slug = base;
    for (let n = 2; ; n++) {
      const clash = await tx.store.findFirst({
        where: { slug, ...(ignoreId ? { NOT: { id: ignoreId } } : {}) },
        select: { id: true },
      });
      if (!clash) return slug;
      slug = `${base}-${n}`;
    }
  }
}
