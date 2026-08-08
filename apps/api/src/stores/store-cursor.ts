import { InvalidStoreCursorError } from "./stores.errors";

/**
 * Keyset pagination cursor for the store list.
 *
 * The list is ordered by `updatedAt DESC, id DESC`, so a cursor has to carry
 * both columns: `updatedAt` alone is not unique, and two stores saved in the
 * same millisecond would otherwise be skipped or repeated. `id` breaks the tie.
 *
 * Keyset rather than OFFSET because the ordering column is the one that changes
 * on every save: with OFFSET, saving a store while paging shifts it to the front
 * and the reader sees a row twice or not at all. A cursor pins the position to
 * data instead of to a count.
 *
 * The encoding is base64url of `<epochMillis>:<id>`, which is opaque enough that
 * clients treat it as a token rather than something to construct, and cheap
 * enough to decode without a lookup. It is not signed: it addresses a page
 * boundary, not a permission — every query is still scoped to the caller's own
 * `ownerId`, so a forged cursor can only move someone around their own list.
 */
export interface StoreCursor {
  updatedAt: Date;
  id: string;
}

export function encodeStoreCursor(cursor: StoreCursor): string {
  return Buffer.from(`${cursor.updatedAt.getTime()}:${cursor.id}`, "utf8").toString(
    "base64url",
  );
}

/** Throws `InvalidStoreCursorError` (→ 400) rather than silently paging from the top. */
export function decodeStoreCursor(raw: string): StoreCursor {
  const decoded = Buffer.from(raw, "base64url").toString("utf8");
  const separator = decoded.indexOf(":");
  if (separator === -1) throw new InvalidStoreCursorError(raw);

  const millis = Number(decoded.slice(0, separator));
  const id = decoded.slice(separator + 1);
  if (!Number.isSafeInteger(millis) || millis < 0 || id.length === 0) {
    throw new InvalidStoreCursorError(raw);
  }

  return { updatedAt: new Date(millis), id };
}
