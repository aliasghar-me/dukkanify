import { describe, it, expect, vi } from "vitest";
import { StoresService } from "./stores.service";
import type { StoresRepository } from "./stores.repository";
import { MetricsService } from "../common/observability/metrics.service";
import { isAppError } from "../common/errors/app-error";

const USER_A = "user-a";
const USER_B = "user-b";
const STORE_OF_A = "store-owned-by-a";

/**
 * A repository stub that models the one behaviour the tests care about:
 * `findByIdForOwner` is owner-scoped, so it returns a row only when the id and
 * the owner id match. That mirrors the real `WHERE id = ? AND ownerId = ?`.
 */
function repositoryStub(overrides: Partial<StoresRepository> = {}) {
  const rows: Record<string, { id: string; ownerId: string; name: string }> = {
    [STORE_OF_A]: { id: STORE_OF_A, ownerId: USER_A, name: "Noor" },
  };

  const repo = {
    findByIdForOwner: vi.fn(async (id: string, ownerId: string) => {
      const row = rows[id];
      return row && row.ownerId === ownerId ? row : null;
    }),
    findBySlugPublished: vi.fn(async () => null),
    listForOwner: vi.fn(async () => []),
    publishedSlugs: vi.fn(async () => [{ slug: "noor" }]),
    save: vi.fn(async () => STORE_OF_A),
    setStatus: vi.fn(async () => undefined),
    ...overrides,
  };
  return repo as unknown as StoresRepository & typeof repo;
}

function makeService(repo = repositoryStub()) {
  const metrics = new MetricsService();
  return { service: new StoresService(repo, metrics), repo, metrics };
}

describe("StoresService — tenant isolation", () => {
  it("returns the store to its owner", async () => {
    const { service } = makeService();
    await expect(service.getOwned(STORE_OF_A, USER_A)).resolves.toMatchObject({
      id: STORE_OF_A,
    });
  });

  it("does not return user A's store to user B", async () => {
    const { service } = makeService();

    const error = await service.getOwned(STORE_OF_A, USER_B).catch((e: unknown) => e);

    expect(isAppError(error) && error.kind).toBe("not_found");
    // Crucially, *not* the other tenant's data, and not a 403 either — a 403
    // would confirm the id exists. See stores.errors.ts.
    expect(isAppError(error) && error.status).toBe(404);
  });

  it("scopes the ownership check in the query, not after the fetch", async () => {
    const { service, repo } = makeService();
    await service.getOwned(STORE_OF_A, USER_B).catch(() => undefined);

    // The owner id must reach the repository. If it did not, the row would have
    // been loaded into memory before being rejected.
    expect(repo.findByIdForOwner).toHaveBeenCalledWith(STORE_OF_A, USER_B);
  });

  it("refuses to overwrite a store the caller does not own", async () => {
    const { service, repo } = makeService();

    const error = await service
      .save({ ownerId: USER_B, storeId: STORE_OF_A, label: "Hijack", def: {} as never })
      .catch((e: unknown) => e);

    expect(isAppError(error) && error.status).toBe(404);
    // The write must never have been attempted.
    expect(repo.save).not.toHaveBeenCalled();
  });

  it("refuses to publish a store the caller does not own", async () => {
    const { service, repo } = makeService();

    const error = await service
      .setStatus(STORE_OF_A, USER_B, "published")
      .catch((e: unknown) => e);

    expect(isAppError(error) && error.status).toBe(404);
    expect(repo.setStatus).not.toHaveBeenCalled();
  });

  it("404s an unpublished store on the public route", async () => {
    const { service } = makeService();
    const error = await service.getPublic("not-published").catch((e: unknown) => e);
    expect(isAppError(error) && error.kind).toBe("not_found");
  });

  it("keeps the failing store id in the log context, not in the message", async () => {
    const { service } = makeService();
    const error = await service.getOwned(STORE_OF_A, USER_B).catch((e: unknown) => e);

    expect(isAppError(error) && error.publicMessage).toBe("Store not found");
    expect(isAppError(error) && error.context).toMatchObject({ storeId: STORE_OF_A });
  });
});

describe("StoresService — metrics", () => {
  it("counts a create and an update differently", async () => {
    const { service, metrics } = makeService();

    await service.save({ ownerId: USER_A, label: "Initial", def: {} as never });
    expect(metrics.snapshot().counters.store_created).toBe(1);

    await service.save({
      ownerId: USER_A,
      storeId: STORE_OF_A,
      label: "Edit",
      def: {} as never,
    });
    expect(metrics.snapshot().counters.store_saved).toBe(1);
  });

  it("counts a publish but not an unpublish", async () => {
    const { service, metrics } = makeService();

    await service.setStatus(STORE_OF_A, USER_A, "published");
    await service.setStatus(STORE_OF_A, USER_A, "draft");

    expect(metrics.snapshot().counters.store_published).toBe(1);
  });
});
