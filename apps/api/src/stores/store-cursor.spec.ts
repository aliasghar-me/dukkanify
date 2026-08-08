import { describe, it, expect, vi } from "vitest";
import { decodeStoreCursor, encodeStoreCursor } from "./store-cursor";
import { StoresRepository } from "./stores.repository";
import type { PrismaService } from "../common/prisma/prisma.service";
import { isAppError } from "../common/errors/app-error";

describe("store cursor", () => {
  it("round-trips both ordering columns", () => {
    const cursor = { updatedAt: new Date("2026-08-08T10:11:12.345Z"), id: "store-7" };

    const decoded = decodeStoreCursor(encodeStoreCursor(cursor));

    // Millisecond precision matters: Prisma stores timestamp(3), so losing it
    // would make the keyset predicate skip or repeat rows saved in the same second.
    expect(decoded.updatedAt.toISOString()).toBe("2026-08-08T10:11:12.345Z");
    expect(decoded.id).toBe("store-7");
  });

  it("survives ids containing the separator", () => {
    const cursor = { updatedAt: new Date(1), id: "weird:id:with:colons" };
    expect(decodeStoreCursor(encodeStoreCursor(cursor)).id).toBe("weird:id:with:colons");
  });

  it.each([
    ["not base64 at all", "!!!!"],
    ["base64 without a separator", Buffer.from("nonsense").toString("base64url")],
    ["a non-numeric timestamp", Buffer.from("abc:store-1").toString("base64url")],
    ["an empty id", Buffer.from("123:").toString("base64url")],
  ])("rejects %s with a 400 rather than paging from the top", (_label, raw) => {
    const error = (() => {
      try {
        decodeStoreCursor(raw);
        return null;
      } catch (e: unknown) {
        return e;
      }
    })();

    // Silently restarting at page one would loop a broken client forever.
    expect(isAppError(error) && error.status).toBe(400);
  });

  it("keeps the offending cursor in the log context, not the message", () => {
    const error = (() => {
      try {
        decodeStoreCursor("!!!!");
        return null;
      } catch (e: unknown) {
        return e;
      }
    })();

    expect(isAppError(error) && error.publicMessage).toBe(
      "That page cursor is not valid",
    );
    expect(isAppError(error) && error.context).toMatchObject({ cursor: "!!!!" });
  });
});

/** Rows newest-first, one millisecond apart. */
function rows(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `store-${i}`,
    name: `Store ${i}`,
    slug: `store-${i}`,
    status: "draft",
    updatedAt: new Date(1_000 - i),
  }));
}

function repositoryOver(available: ReturnType<typeof rows>) {
  const findMany = vi.fn(async ({ take }: { take: number }) => available.slice(0, take));
  const prisma = { store: { findMany } } as unknown as PrismaService;
  return { repo: new StoresRepository(prisma), findMany };
}

describe("StoresRepository.listForOwner — paging", () => {
  it("returns at most `limit` rows and a cursor when more exist", async () => {
    const { repo, findMany } = repositoryOver(rows(10));

    const page = await repo.listForOwner("owner-1", { limit: 3 });

    // The extra row is a lookahead, not a result: it answers "is there a next
    // page?" without a second count(*) over the table.
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 4 }));
    expect(page.items).toHaveLength(3);
    expect(page.nextCursor).not.toBeNull();
  });

  it("reports no cursor on the last page", async () => {
    const { repo } = repositoryOver(rows(3));

    const page = await repo.listForOwner("owner-1", { limit: 3 });

    expect(page.items).toHaveLength(3);
    expect(page.nextCursor).toBeNull();
  });

  it("points the cursor at the last returned row, not the lookahead", async () => {
    const { repo } = repositoryOver(rows(10));

    const page = await repo.listForOwner("owner-1", { limit: 3 });
    const resumeAt = decodeStoreCursor(page.nextCursor!);

    // Resuming from the lookahead row would silently drop it from the results.
    expect(resumeAt.id).toBe("store-2");
  });

  it("scopes the keyset predicate to the owner and breaks ties on id", async () => {
    const { repo, findMany } = repositoryOver(rows(10));
    const cursor = encodeStoreCursor({ updatedAt: new Date(500), id: "store-4" });

    await repo.listForOwner("owner-1", { limit: 3, cursor: decodeStoreCursor(cursor) });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          ownerId: "owner-1",
          OR: [
            { updatedAt: { lt: new Date(500) } },
            { updatedAt: new Date(500), id: { lt: "store-4" } },
          ],
        },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      }),
    );
  });
});
