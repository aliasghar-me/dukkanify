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
