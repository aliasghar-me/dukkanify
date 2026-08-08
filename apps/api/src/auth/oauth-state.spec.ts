import { describe, it, expect } from "vitest";
import {
  OAUTH_STATE_TTL_MS,
  createOAuthState,
  oauthStateCookieOptions,
  verifyOAuthState,
} from "./oauth-state";

const SECRET = "a-test-secret-that-is-long-enough-to-be-real";
const NOW = 1_800_000_000_000;

function verify(overrides: Partial<Parameters<typeof verifyOAuthState>[0]> = {}) {
  const token = createOAuthState(SECRET, NOW);
  return verifyOAuthState({
    token,
    cookie: token,
    secret: SECRET,
    now: NOW,
    ...overrides,
  });
}

describe("OAuth state", () => {
  it("accepts a token that came back to the browser that minted it", () => {
    expect(verify()).toEqual({ ok: true });
  });

  it("issues a different token every time", () => {
    // A fixed state would be replayable forever; the nonce is what makes each
    // login attempt distinct even within the same millisecond.
    const a = createOAuthState(SECRET, NOW);
    const b = createOAuthState(SECRET, NOW);
    expect(a).not.toBe(b);
  });

  it("rejects a validly-signed token from a different browser", () => {
    // The attack itself: the attacker starts their own login, then feeds the
    // resulting callback to the victim. The signature is genuine; the cookie
    // is what does not match.
    const attackerToken = createOAuthState(SECRET, NOW);
    const victimCookie = createOAuthState(SECRET, NOW);

    expect(
      verifyOAuthState({
        token: attackerToken,
        cookie: victimCookie,
        secret: SECRET,
        now: NOW,
      }),
    ).toEqual({ ok: false, reason: "mismatch" });
  });

  it("rejects a token this server did not sign", () => {
    const forged = createOAuthState("some-other-secret", NOW);

    expect(
      verifyOAuthState({ token: forged, cookie: forged, secret: SECRET, now: NOW }),
    ).toEqual({ ok: false, reason: "bad_signature" });
  });

  it("rejects a token whose payload was edited to extend its life", () => {
    const token = createOAuthState(SECRET, NOW);
    const [nonce, , signature] = token.split(".");
    const tampered = `${nonce}.${NOW + OAUTH_STATE_TTL_MS}.${signature}`;

    expect(
      verifyOAuthState({ token: tampered, cookie: tampered, secret: SECRET, now: NOW }),
    ).toEqual({ ok: false, reason: "bad_signature" });
  });

  it("rejects an expired token", () => {
    expect(verify({ now: NOW + OAUTH_STATE_TTL_MS + 1 })).toEqual({
      ok: false,
      reason: "expired",
    });
  });

  it("accepts one that is old but still inside the window", () => {
    expect(verify({ now: NOW + OAUTH_STATE_TTL_MS - 1 })).toEqual({ ok: true });
  });

  it("rejects a token issued in the future", () => {
    // Guards against a hand-crafted timestamp buying an unbounded lifetime.
    expect(verify({ now: NOW - 1 })).toEqual({ ok: false, reason: "expired" });
  });

  it.each([
    ["no state parameter", { token: undefined }],
    ["no cookie to compare against", { cookie: undefined }],
  ])("rejects a callback with %s", (_label, overrides) => {
    expect(verify(overrides)).toEqual({ ok: false, reason: "missing" });
  });

  it("rejects a malformed token", () => {
    expect(
      verifyOAuthState({ token: "nope", cookie: "nope", secret: SECRET, now: NOW }),
    ).toEqual({ ok: false, reason: "malformed" });
  });
});

describe("OAuth state cookie options", () => {
  const base = {
    httpOnly: true,
    secure: true,
    path: "/",
  } as const;

  it("downgrades SameSite=Strict to Lax", () => {
    // A strict cookie is not sent on the cross-site top-level navigation back
    // from Google, so every login would fail verification with no cookie at all.
    const options = oauthStateCookieOptions({ ...base, sameSite: "strict" });
    expect(options.sameSite).toBe("lax");
  });

  it.each(["lax", "none"] as const)("leaves SameSite=%s alone", (sameSite) => {
    expect(oauthStateCookieOptions({ ...base, sameSite }).sameSite).toBe(sameSite);
  });

  it("expires with the token rather than with the session", () => {
    const options = oauthStateCookieOptions({ ...base, sameSite: "lax" });
    expect(options.maxAge).toBe(OAUTH_STATE_TTL_MS);
    expect(options.httpOnly).toBe(true);
  });
});
