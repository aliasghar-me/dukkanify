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
