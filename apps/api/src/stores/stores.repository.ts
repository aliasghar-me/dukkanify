import { Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { slugify, type StoreDefinition, type StoreStatus } from "@dukkanify/core";
import { PrismaService } from "../common/prisma/prisma.service";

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

  listForOwner(ownerId: string) {
    return this.prisma.store.findMany({
      where: { ownerId },
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, slug: true, updatedAt: true, status: true },
    });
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
  }): Promise<string> {
    const { ownerId, storeId, label, def } = params;

    return this.prisma.$transaction(async (tx) => {
      const uniqueSlug = await this.ensureUniqueSlug(
        tx,
        slugify(def.slug || def.name),
        storeId,
      );

      const store = storeId
        ? await tx.store.update({
            where: { id: storeId },
            data: this.storeData(def, uniqueSlug),
          })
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
