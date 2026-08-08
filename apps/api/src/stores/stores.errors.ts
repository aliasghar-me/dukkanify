import { AppError } from "../common/errors/app-error";

/**
 * Deliberately one error for both "no such store" and "not your store".
 *
 * Returning 403 for a store that exists but belongs to someone else is an
 * existence oracle: an attacker can enumerate ids and learn which ones are real
 * from the status code alone, even though they never see the data. Answering 404
 * either way tells them nothing. The two cases are still distinguishable in the
 * logs, where the distinction is actually useful.
 */
export class StoreNotFoundError extends AppError {
  constructor(storeId: string, ownerId: string, reason: "missing" | "not_owned") {
    super("not_found", "Store not found", {
      context: { storeId, ownerId, reason },
    });
  }
}

export class PublishedStoreNotFoundError extends AppError {
  constructor(slug: string) {
    super("not_found", "Store not found", { context: { slug } });
  }
}

/**
 * A cursor the server did not issue.
 *
 * Answered as a 400 rather than by quietly restarting from the first page: a
 * client paging with a corrupted token would otherwise loop over the same rows
 * forever and never learn why.
 */
export class InvalidStoreCursorError extends AppError {
  constructor(cursor: string) {
    super("validation_failed", "That page cursor is not valid", {
      context: { cursor },
    });
  }
}

/**
 * The store moved on under the caller.
 *
 * Two tabs editing one store used to be last-write-wins: `save` replaces the
 * child rows wholesale, so the slower tab silently discarded the faster one's
 * work. The transaction kept the data *consistent*, which is precisely what
 * made the loss invisible. A 409 turns silent loss into a decision the merchant
 * gets to make.
 */
export class StoreStaleError extends AppError {
  constructor(storeId: string, expectedUpdatedAt: Date) {
    super("conflict", "This store was changed somewhere else after you opened it", {
      context: { storeId, expectedUpdatedAt: expectedUpdatedAt.toISOString() },
    });
  }
}

/**
 * A section id that is not on a store the caller owns.
 *
 * 404 for both "no such section" and "not your section", for the same
 * enumeration reason as StoreNotFoundError. Note that section ids are not
 * stable across saves — `save` replaces child rows wholesale — so a client
 * holding an id from before someone else's save will land here legitimately.
 */
export class SectionNotFoundError extends AppError {
  constructor(storeId: string, sectionId: string) {
    super("not_found", "That section no longer exists", {
      context: { storeId, sectionId },
    });
  }
}

/**
 * The store's own rows no longer satisfy the contract.
 *
 * Reachable when the schema tightens under data written by an older version.
 * It blocks the *write* rather than the read, so a partial update can never
 * record a version snapshot that nobody could restore.
 */
export class StoreSnapshotInvalidError extends AppError {
  constructor(storeId: string, issues: string) {
    super(
      "conflict",
      "This store predates the current format and needs a full regenerate before it can be edited section by section",
      { context: { storeId, issues } },
    );
  }
}

export class StoreVersionNotFoundError extends AppError {
  constructor(storeId: string, version: number) {
    super("not_found", "That version does not exist", {
      context: { storeId, version },
    });
  }
}

/**
 * A snapshot that no longer satisfies the contract.
 *
 * Only reachable if the schema tightened after the snapshot was written, which
 * is exactly when restoring blindly would be worst: it would reintroduce data
 * the current rules reject. Snapshots are re-validated on the way out for the
 * same reason model output is validated on the way in — stored data is still
 * untrusted input once the rules have moved.
 */
export class StoreVersionInvalidError extends AppError {
  constructor(storeId: string, version: number, issues: string) {
    super(
      "conflict",
      "That version predates the current store format and cannot be restored",
      { context: { storeId, version, issues } },
    );
  }
}
