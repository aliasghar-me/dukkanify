import { describe, it, expect, vi } from "vitest";
import { StoresService } from "./stores.service";
import type { StoresRepository } from "./stores.repository";
import { MetricsService } from "../common/observability/metrics.service";
import { isAppError } from "../common/errors/app-error";
import { encodeStoreCursor } from "./store-cursor";
import { relationalStore } from "./store-fixture";
import { StoreEventsService, type StoreEvent } from "./store-events.service";
import type { AiGenerationService } from "../ai/ai-generation.service";
import type { SectionDef } from "@dukkanify/core";

const REGENERATED: SectionDef = {
  type: "hero",
  headline: "Warmth, bottled",
  subheadline: "Hand-blended oud from the Emirates.",
  ctaLabel: "Explore",
};

const USER_A = "user-a";
const USER_B = "user-b";
const STORE_OF_A = "store-owned-by-a";

/**
 * A repository stub that models the one behaviour the tests care about:
 * `findByIdForOwner` is owner-scoped, so it returns a row only when the id and
 * the owner id match. That mirrors the real `WHERE id = ? AND ownerId = ?`.
 */
function repositoryStub(overrides: Partial<StoresRepository> = {}) {
  const rows: Record<
    string,
    { id: string; ownerId: string; name: string; updatedAt: Date }
  > = {
    [STORE_OF_A]: {
      id: STORE_OF_A,
      ownerId: USER_A,
      name: "Noor",
      // Carried because change notifications quote the version they produced.
      updatedAt: new Date("2026-08-08T09:00:00.000Z"),
    },
  };

  const repo = {
    findByIdForOwner: vi.fn(async (id: string, ownerId: string) => {
      const row = rows[id];
      return row && row.ownerId === ownerId ? row : null;
    }),
    findBySlugPublished: vi.fn(async () => null),
    listForOwner: vi.fn(async () => ({ items: [], nextCursor: null })),
    save: vi.fn(async () => STORE_OF_A),
    setStatus: vi.fn(async () => undefined),
    ...overrides,
  };
  return repo as unknown as StoresRepository & typeof repo;
}

function makeService(repo = repositoryStub(), ai = aiStub()) {
  const metrics = new MetricsService();
  const events = new StoreEventsService();
  return {
    service: new StoresService(repo, metrics, ai, events),
    repo,
    metrics,
    ai,
    events,
  };
}

/** Regeneration is exercised in its own suite; elsewhere it must never be called. */
function aiStub(section: SectionDef = REGENERATED) {
  const ai = { regenerateSection: vi.fn(async () => section) };
  return ai as unknown as AiGenerationService & typeof ai;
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

describe("StoresService — listing", () => {
  it("decodes the cursor before it reaches the query layer", async () => {
    const { service, repo } = makeService();
    const cursor = encodeStoreCursor({ updatedAt: new Date(1_700), id: "store-9" });

    await service.list(USER_A, { limit: 20, cursor });

    expect(repo.listForOwner).toHaveBeenCalledWith(USER_A, {
      limit: 20,
      cursor: { updatedAt: new Date(1_700), id: "store-9" },
    });
  });

  it("rejects a malformed cursor without querying at all", async () => {
    const { service, repo } = makeService();

    const error = await service
      .list(USER_A, { limit: 20, cursor: "!!!!" })
      .catch((e: unknown) => e);

    expect(isAppError(error) && error.status).toBe(400);
    expect(repo.listForOwner).not.toHaveBeenCalled();
  });

  it("scopes the list to the caller", async () => {
    const { service, repo } = makeService();
    await service.list(USER_B, { limit: 5 });
    expect(repo.listForOwner).toHaveBeenCalledWith(USER_B, {
      limit: 5,
      cursor: undefined,
    });
  });
});

describe("StoresService — section regeneration", () => {
  function makeRegenService(section: SectionDef = REGENERATED) {
    const store = relationalStore();
    const repo = repositoryStub({
      findByIdForOwner: vi.fn(async (id: string, ownerId: string) =>
        id === store.id && ownerId === store.ownerId ? store : null,
      ),
      replaceSection: vi.fn(async () => undefined),
    } as unknown as Partial<StoresRepository>);
    const ai = aiStub(section);
    return { ...makeService(repo, ai), store };
  }

  it("re-prompts with the section as it stands and the store around it", async () => {
    const { service, ai } = makeRegenService();

    await service.regenerateSection({
      storeId: "store-1",
      ownerId: USER_A,
      sectionId: "section-hero",
      instruction: "Make it warmer",
    });

    expect(ai.regenerateSection).toHaveBeenCalledWith(
      expect.objectContaining({
        current: expect.objectContaining({ type: "hero" }),
        storeName: "Noor Perfumes",
        locale: "en-AE",
        instruction: "Make it warmer",
      }),
    );
  });

  it("writes a snapshot of the whole store, not just the new section", async () => {
    const { service, repo } = makeRegenService();

    await service.regenerateSection({
      storeId: "store-1",
      ownerId: USER_A,
      sectionId: "section-hero",
    });

    const call = vi.mocked(repo.replaceSection).mock.calls[0]![0];
    // A version has to be restorable on its own, so it carries the whole
    // definition — with only the regenerated section changed.
    expect(call.snapshot.products).toHaveLength(8);
    expect(call.snapshot.pages).toHaveLength(3);
    expect(call.snapshot.pages[0]!.sections[0]).toEqual(REGENERATED);
    expect(call.snapshot.pages[0]!.sections[1]).toEqual({
      type: "products",
      title: "Our range",
    });
  });

  it("leaves the other pages untouched in the snapshot", async () => {
    const { service, repo } = makeRegenService();

    await service.regenerateSection({
      storeId: "store-1",
      ownerId: USER_A,
      sectionId: "section-hero",
    });

    const call = vi.mocked(repo.replaceSection).mock.calls[0]![0];
    expect(call.snapshot.pages[1]!.sections[0]).toMatchObject({ type: "richText" });
    expect(call.snapshot.pages[2]!.sections[0]).toMatchObject({ type: "contact" });
  });

  it("404s a section id that is not on this store", async () => {
    const { service, ai } = makeRegenService();

    const error = await service
      .regenerateSection({
        storeId: "store-1",
        ownerId: USER_A,
        sectionId: "section-from-another-store",
      })
      .catch((e: unknown) => e);

    expect(isAppError(error) && error.status).toBe(404);
    // And crucially, no paid model call was made on the way to finding out.
    expect(ai.regenerateSection).not.toHaveBeenCalled();
  });

  it("404s before regenerating for a caller who does not own the store", async () => {
    const { service, ai, repo } = makeRegenService();

    const error = await service
      .regenerateSection({
        storeId: "store-1",
        ownerId: USER_B,
        sectionId: "section-hero",
      })
      .catch((e: unknown) => e);

    expect(isAppError(error) && error.status).toBe(404);
    expect(ai.regenerateSection).not.toHaveBeenCalled();
    expect(repo.replaceSection).not.toHaveBeenCalled();
  });
});

describe("StoresService — change notifications", () => {
  /** Collects everything published for one store id. */
  function listen(events: StoreEventsService, storeId: string) {
    const received: StoreEvent[] = [];
    events.subscribe(storeId, (e) => received.push(e));
    return received;
  }

  it("announces a save", async () => {
    const { service, events } = makeService();
    const received = listen(events, STORE_OF_A);

    await service.save({
      ownerId: USER_A,
      storeId: STORE_OF_A,
      label: "Edit",
      def: {} as never,
    });

    expect(received.map((e) => e.kind)).toEqual(["store_updated"]);
  });

  it("distinguishes publishing from editing", async () => {
    const { service, events } = makeService();
    const received = listen(events, STORE_OF_A);

    await service.setStatus(STORE_OF_A, USER_A, "published");

    expect(received.map((e) => e.kind)).toEqual(["store_status_changed"]);
  });

  it("carries no store content", async () => {
    const { service, events } = makeService();
    const received = listen(events, STORE_OF_A);

    await service.setStatus(STORE_OF_A, USER_A, "published");

    // A stream authorised once may outlive the caller's access to the store,
    // so an event is a nudge to re-fetch — never the data itself.
    expect(Object.keys(received[0]!).sort()).toEqual(["kind", "storeId", "updatedAt"]);
  });

  it("carries the version it produced, so the writer can ignore its own echo", async () => {
    const { service, events } = makeService();
    const received = listen(events, STORE_OF_A);

    const saved = await service.setStatus(STORE_OF_A, USER_A, "published");

    // Without this, every save would raise a "changed elsewhere" banner in the
    // very tab that did the saving.
    expect(received[0]!.updatedAt).toBe(saved.updatedAt.toISOString());
  });

  it("says nothing when the write was refused", async () => {
    const { service, events } = makeService();
    const received = listen(events, STORE_OF_A);

    await service.setStatus(STORE_OF_A, USER_B, "published").catch(() => undefined);

    expect(received).toEqual([]);
  });

  it("does not leak one store's events to another's subscribers", async () => {
    const { service, events } = makeService();
    const otherStore = listen(events, "some-other-store");

    await service.setStatus(STORE_OF_A, USER_A, "published");

    expect(otherStore).toEqual([]);
  });

  it("stops delivering after unsubscribe", async () => {
    const { service, events } = makeService();
    const received: StoreEvent[] = [];
    const unsubscribe = events.subscribe(STORE_OF_A, (e) => received.push(e));

    unsubscribe();
    await service.setStatus(STORE_OF_A, USER_A, "published");

    // The controller calls this on connection close; if it did not, the closure
    // holding the HTTP response would be retained for the life of the process.
    expect(received).toEqual([]);
    expect(events.subscriberCount(STORE_OF_A)).toBe(0);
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
