import { AppError } from "../common/errors/app-error";
import type { OAuthStateFailure } from "./oauth-state";

/**
 * The OAuth callback could not be tied back to the browser that started it.
 *
 * 403 rather than 401: the caller is not being asked to authenticate — the
 * request is being refused outright, and offering "sign in again" as the remedy
 * would walk a victim straight back into the same trap.
 *
 * The specific failure (`mismatch` vs `expired` vs `bad_signature`) is the
 * difference between an attack and someone leaving the tab open over lunch, so
 * it goes in the log context. It stays out of the response for the same reason
 * every other error's context does: it is diagnostic, not the user's business.
 */
export class OAuthStateInvalidError extends AppError {
  constructor(reason: OAuthStateFailure) {
    super("forbidden", "That sign-in link has expired. Please start again.", {
      context: { reason },
    });
  }
}
