import { describe, it, expect, vi } from "vitest";
import { StoresRepository } from "./stores.repository";
import type { PrismaService } from "../common/prisma/prisma.service";
import { isAppError } from "../common/errors/app-error";
import type { StoreDefinition } from "@dukkanify/core";

const DEF = {
  name: "Noor",
  slug: "noor",
  description: "A store",
  theme: {},
  locale: "en-AE",
  direction: "ltr",
  currency: "AED",
  products: [],
  pages: [],
} as unknown as StoreDefinition;

const EXPECTED = new Date("2026-08-08T09:00:00.000Z");

/**
 * A transaction client that records what the save attempted. `updateMany`
 * returns the caller-supplied count, which is how we simulate the precondition
 * matching (1) or having been overtaken by another writer (0).
 */
function transactionStub(updatedCount: number) {
  const tx = {
    store: {
      findFirst: vi.fn(async () => null), // slug is unique
      findUniqueOrThrow: vi.fn(async () => ({ id: "store-1" })),
      update: vi.fn(async () => ({ id: "store-1" })),
      updateMany: vi.fn(async () => ({ count: updatedCount })),
      create: vi.fn(async () => ({ id: "store-1" })),
    },
    product: { deleteMany: vi.fn(async () => undefined), createMany: vi.fn() },
    page: { deleteMany: vi.fn(async () => undefined), create: vi.fn() },
    storeVersion: { findFirst: vi.fn(async () => null), create: vi.fn() },
  };

  const prisma = {
    $transaction: vi.fn(async (fn: (t: typeof tx) => Promise<string>) => fn(tx)),
  } as unknown as PrismaService;

  return { repo: new StoresRepository(prisma), tx };
}

describe("StoresRepository.save — optimistic concurrency", () => {
  it("expresses the precondition in the UPDATE, not as a read-then-write", async () => {
    const { repo, tx } = transactionStub(1);

    await repo.save({
      ownerId: "owner-1",
      storeId: "store-1",
      label: "Edit",
      def: DEF,
      expectedUpdatedAt: EXPECTED,
    });

    // A SELECT-then-UPDATE would still race under READ COMMITTED: both writers
    // read the same timestamp and both believe they are current.
    expect(tx.store.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "store-1", updatedAt: EXPECTED },
      }),
    );
    expect(tx.store.update).not.toHaveBeenCalled();
  });

  it("refuses a stale save with a 409", async () => {
    const { repo } = transactionStub(0);

    const error = await repo
      .save({
        ownerId: "owner-1",
        storeId: "store-1",
        label: "Edit",
        def: DEF,
        expectedUpdatedAt: EXPECTED,
      })
      .catch((e: unknown) => e);

    expect(isAppError(error) && error.status).toBe(409);
  });

  it("leaves the store's products and pages untouched when it refuses", async () => {
    const { repo, tx } = transactionStub(0);

    await repo
      .save({
        ownerId: "owner-1",
        storeId: "store-1",
        label: "Edit",
        def: DEF,
        expectedUpdatedAt: EXPECTED,
      })
      .catch(() => undefined);

    // `save` replaces child rows wholesale. Reaching those deletes before the
    // precondition failed would destroy the winner's work inside a transaction
    // that then rolls back — correct only because of the rollback, which is a
    // thin thing to rely on. The precondition must come first.
    expect(tx.product.deleteMany).not.toHaveBeenCalled();
    expect(tx.page.deleteMany).not.toHaveBeenCalled();
    expect(tx.storeVersion.create).not.toHaveBeenCalled();
  });

  it("writes unconditionally when no precondition is supplied", async () => {
    const { repo, tx } = transactionStub(0);

    await repo.save({
      ownerId: "owner-1",
      storeId: "store-1",
      label: "Overwrite",
      def: DEF,
    });

    // The deliberate escape hatch behind the conflict prompt's "Overwrite".
    expect(tx.store.update).toHaveBeenCalled();
    expect(tx.store.updateMany).not.toHaveBeenCalled();
    expect(tx.storeVersion.create).toHaveBeenCalled();
  });

  it("does not apply a precondition to a brand-new store", async () => {
    const { repo, tx } = transactionStub(0);

    await repo.save({ ownerId: "owner-1", label: "Initial", def: DEF });

    expect(tx.store.create).toHaveBeenCalled();
    expect(tx.store.updateMany).not.toHaveBeenCalled();
  });
});
