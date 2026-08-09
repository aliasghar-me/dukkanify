import { describe, it, expect } from "vitest";
import { GoogleCallbackGuard } from "./google-auth.guard";
import { isAppError } from "../common/errors/app-error";

/**
 * The token exchange is the one step of the Google flow that runs *after* the
 * state check passes and can still fail for entirely ordinary reasons: the
 * authorization code is single-use and short-lived, so refreshing the callback
 * URL or coming back to a stale tab both reach Google with a spent code.
 *
 * Observed before this guard existed: `TokenError: Malformed auth code` from
 * passport-oauth2 propagated as an unrecognised throw, and the merchant got a
 * flat 500. A 500 for an expected condition is a defect twice over — it reads
 * as "the site is broken" rather than "sign in again", and an unmapped throw
 * is exactly what the error filter exists to prevent.
 */
describe("GoogleCallbackGuard — token exchange failure", () => {
  const guard = new GoogleCallbackGuard();

  it("turns a passport token error into a controlled domain error", () => {
    const tokenError = Object.assign(new Error("Malformed auth code."), {
      name: "TokenError",
    });

    let thrown: unknown;
    try {
      guard.handleRequest(tokenError, false, undefined);
    } catch (error) {
      thrown = error;
    }

    expect(isAppError(thrown)).toBe(true);
    if (!isAppError(thrown)) return;
    // 403, matching every other way this callback can be refused, rather than
    // a 500 that says nothing and looks like an outage.
    expect(thrown.kind).toBe("forbidden");
  });

  it("keeps the provider's message in the log context, never in the response", () => {
    const tokenError = Object.assign(new Error("Malformed auth code."), {
      name: "TokenError",
    });

    try {
      guard.handleRequest(tokenError, false, undefined);
    } catch (error) {
      if (!isAppError(error)) throw new Error("expected an AppError");
      expect(error.publicMessage).not.toContain("Malformed");
      expect(JSON.stringify(error.context)).toContain("Malformed");
    }
  });

  it("refuses a request that produced no user, even without an error", () => {
    // Passport can decline without throwing — no error, no user. Letting that
    // through would set a session cookie for `undefined`.
    expect(() => guard.handleRequest(null, false, undefined)).toThrow();
  });

  it("passes a genuine user straight through", () => {
    const user = { id: "user-1" };
    expect(guard.handleRequest(null, user, undefined)).toBe(user);
  });
});
