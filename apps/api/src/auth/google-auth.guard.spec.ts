import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { ExecutionContext } from "@nestjs/common";
import { GoogleAuthGuard, GoogleCallbackGuard } from "./google-auth.guard";
import { OAUTH_STATE_COOKIE, createOAuthState } from "./oauth-state";
import { resetEnvCache } from "../common/config/env";
import { isAppError } from "../common/errors/app-error";

/**
 * The guards, not just the token helpers.
 *
 * `oauth-state.spec.ts` proves the signing and comparison rules in isolation.
 * Nothing proved that the guards *use* them correctly — that the initiating
 * request actually sets the cookie it later compares against, that the callback
 * rejects a bad pair before passport exchanges the code, and that the cookie is
 * cleared with attributes that actually remove it. Those are the parts a real
 * Google login depends on, and they were the untested half.
 */
const SECRET = "test-secret-not-used-outside-the-test-suite-0123456789";

function contextFor(request: { query?: unknown; cookies?: unknown }) {
  const res = { cookie: vi.fn(), clearCookie: vi.fn() };
  const req = { query: request.query ?? {}, cookies: request.cookies ?? {} };
  const context = {
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
  return { context, res };
}

beforeEach(() => {
  // The guards refuse to run at all without credentials, by design.
  process.env.GOOGLE_CLIENT_ID = "test-client-id";
  process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
  resetEnvCache();
});

afterEach(() => {
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
  delete process.env.COOKIE_SAMESITE;
  resetEnvCache();
});

describe("GoogleAuthGuard — starting the flow", () => {
  it("sets the state cookie and sends the same value to Google", () => {
    const { context, res } = contextFor({});

    const options = new GoogleAuthGuard().getAuthenticateOptions(context);

    expect(res.cookie).toHaveBeenCalledTimes(1);
    const [name, value] = res.cookie.mock.calls[0]!;
    expect(name).toBe(OAUTH_STATE_COOKIE);
    // If these two ever diverge, every login fails verification on the way back.
    expect(value).toBe(options.state);
  });

  it("scopes the cookie so it survives the return trip from Google", () => {
    const { context, res } = contextFor({});
    new GoogleAuthGuard().getAuthenticateOptions(context);

    const options = res.cookie.mock.calls[0]![2] as Record<string, unknown>;
    expect(options.httpOnly).toBe(true);
    // SameSite=Strict is not sent on a cross-site top-level navigation, which
    // is exactly what the callback is.
    expect(options.sameSite).not.toBe("strict");
  });

  it("issues a different token per attempt", () => {
    const a = new GoogleAuthGuard().getAuthenticateOptions(contextFor({}).context);
    const b = new GoogleAuthGuard().getAuthenticateOptions(contextFor({}).context);
    expect(a.state).not.toBe(b.state);
  });
});

describe("GoogleCallbackGuard — finishing the flow", () => {
  function attempt(request: { query?: unknown; cookies?: unknown }) {
    const { context, res } = contextFor(request);
    let error: unknown = null;
    try {
      const outcome = new GoogleCallbackGuard().canActivate(context);

      // When verification passes, the guard hands off to passport, which has no
      // strategy registered in a unit context and rejects asynchronously. That
      // rejection is expected and irrelevant to what these tests assert, but an
      // unattached promise makes it an unhandled rejection that fails the whole
      // run. Attached deliberately rather than suppressed globally, so a real
      // synchronous failure is still surfaced through `error`.
      if (outcome instanceof Promise) void outcome.catch(() => undefined);
    } catch (e) {
      error = e;
    }
    return { error, res };
  }

  it.each([
    ["no state parameter and no cookie", {}],
    ["a state parameter but no cookie", { query: { state: createOAuthState(SECRET) } }],
    [
      "a cookie but no state parameter",
      { cookies: { [OAUTH_STATE_COOKIE]: createOAuthState(SECRET) } },
    ],
  ])("refuses a callback with %s", (_label, request) => {
    const { error } = attempt(request);
    expect(isAppError(error) && error.status).toBe(403);
  });

  it("refuses a validly-signed token from a different browser", () => {
    // The attack: the attacker starts their own login and feeds the resulting
    // callback to the victim, whose cookie does not match.
    const { error } = attempt({
      query: { state: createOAuthState(SECRET) },
      cookies: { [OAUTH_STATE_COOKIE]: createOAuthState(SECRET) },
    });

    expect(isAppError(error) && error.status).toBe(403);
  });

  it("gets past verification when the token and cookie agree", () => {
    const state = createOAuthState(SECRET);
    const { error } = attempt({
      query: { state },
      cookies: { [OAUTH_STATE_COOKIE]: state },
    });

    // super.canActivate() reaches passport, which has no strategy registered in
    // a unit test — any error is acceptable *except* the state rejection, which
    // is what proves verification passed.
    expect(isAppError(error) && error.kind === "forbidden").toBe(false);
  });

  it("clears the cookie even when it rejects the callback", () => {
    // Leaving a rejected token in place lets an attacker retry it.
    const { res } = attempt({ query: { state: "nonsense" } });
    expect(res.clearCookie).toHaveBeenCalledWith(OAUTH_STATE_COOKIE, expect.anything());
  });

  it("clears the cookie with the attributes it was set with", () => {
    // A browser only removes a cookie when path, domain, secure and sameSite
    // all match the ones used to set it. The state cookie downgrades
    // SameSite=Strict to Lax so it survives the redirect back, so clearing it
    // with the session cookie's raw options leaves it in place under
    // COOKIE_SAMESITE=strict — and the single-use guarantee quietly dies.
    process.env.COOKIE_SAMESITE = "strict";
    resetEnvCache();

    const setOptions = (() => {
      const { context, res } = contextFor({});
      new GoogleAuthGuard().getAuthenticateOptions(context);
      return res.cookie.mock.calls[0]![2] as Record<string, unknown>;
    })();

    const { res } = attempt({ query: { state: "nonsense" } });
    const clearOptions = res.clearCookie.mock.calls[0]![1] as Record<string, unknown>;

    expect(clearOptions.sameSite).toBe(setOptions.sameSite);
    expect(clearOptions.path).toBe(setOptions.path);
    expect(clearOptions.secure).toBe(setOptions.secure);
  });

  it("deletes the cookie rather than re-setting an empty one", () => {
    // Express derives `expires` from `maxAge`, so forwarding the set-options
    // wholesale overwrites the deletion's epoch expiry with a future one and
    // the cookie survives — empty, but present, for its full lifetime.
    const { res } = attempt({ query: { state: "nonsense" } });
    const clearOptions = res.clearCookie.mock.calls[0]![1] as Record<string, unknown>;

    expect(clearOptions).not.toHaveProperty("maxAge");
  });
});
