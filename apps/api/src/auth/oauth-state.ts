import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { sessionCookieOptions } from "../common/config/env";

/**
 * Login-CSRF protection for the Google OAuth flow.
 *
 * ## What this defends against
 *
 * Without a `state` parameter, an attacker can complete a Google login as
 * *themselves*, capture the resulting `code`, and then trick a victim's browser
 * into visiting the callback with it. The victim's browser is silently signed
 * in as the attacker. That is not account takeover — the victim's data is never
 * exposed — but anything the victim then creates lands in the attacker's
 * account, where the attacker can read it.
 *
 * ## Why it is built this way
 *
 * `passport`'s built-in `state: true` stores the value server-side and needs
 * `express-session`, which would mean adding a session store to an API whose
 * whole session design is a stateless signed cookie. So the state is:
 *
 * - **signed** — HMAC-SHA256 under `JWT_SECRET`, so it cannot be forged; and
 * - **double-submitted** — the same token goes to Google in the `state` query
 *   parameter *and* into a short-lived cookie, so a token minted in the
 *   attacker's browser will not match the cookie in the victim's.
 *
 * Neither half is sufficient alone. The signature alone would accept any token
 * this server ever issued, including one the attacker obtained legitimately.
 * The cookie alone would accept any value an attacker could set.
 */
export const OAUTH_STATE_COOKIE = "dukkanify_oauth_state";

/**
 * How long a login may sit half-finished. Long enough to survive picking an
 * account and a 2FA prompt; short enough that a token leaked into a proxy log
 * or browser history is worthless by the time anyone reads it.
 */
export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

/**
 * Cookie options for the state token.
 *
 * Derived from the session cookie's options with one deliberate override:
 * `SameSite=Strict` is downgraded to `Lax`. A strict cookie is *not* sent on a
 * cross-site top-level navigation, and the OAuth callback is exactly that — so
 * a deployment configured `COOKIE_SAMESITE=strict` would find every Google
 * login failing state verification with no cookie to compare against. `Lax`
 * still withholds the cookie from cross-site subresource requests, which is the
 * property the defence actually needs.
 */
export function oauthStateCookieOptions(
  sessionOptions: ReturnType<typeof sessionCookieOptions>,
): ReturnType<typeof sessionCookieOptions> & { maxAge: number } {
  return {
    ...sessionOptions,
    sameSite: sessionOptions.sameSite === "strict" ? "lax" : sessionOptions.sameSite,
    maxAge: OAUTH_STATE_TTL_MS,
  };
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** Length-safe constant-time comparison. `timingSafeEqual` throws on a length mismatch. */
function equals(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function createOAuthState(secret: string, now: number = Date.now()): string {
  const nonce = randomBytes(16).toString("base64url");
  const payload = `${nonce}.${now}`;
  return `${payload}.${sign(payload, secret)}`;
}

export type OAuthStateFailure =
  | "missing" // no state on the request, or no cookie to match it against
  | "mismatch" // the token did not come from this browser
  | "malformed"
  | "bad_signature" // not minted by this server
  | "expired";

export type OAuthStateResult = { ok: true } | { ok: false; reason: OAuthStateFailure };

export function verifyOAuthState(params: {
  /** The `state` query parameter Google echoed back. */
  token: string | undefined;
  /** The value from the browser's state cookie. */
  cookie: string | undefined;
  secret: string;
  now?: number;
  ttlMs?: number;
}): OAuthStateResult {
  const { token, cookie, secret } = params;
  const now = params.now ?? Date.now();
  const ttlMs = params.ttlMs ?? OAUTH_STATE_TTL_MS;

  if (!token || !cookie) return { ok: false, reason: "missing" };
  // Checked before the signature: a validly-signed token from someone else's
  // browser is exactly the attack, and it would pass every later check.
  if (!equals(token, cookie)) return { ok: false, reason: "mismatch" };

  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, reason: "malformed" };
  const [nonce, issuedAt, signature] = parts as [string, string, string];

  if (!equals(sign(`${nonce}.${issuedAt}`, secret), signature)) {
    return { ok: false, reason: "bad_signature" };
  }

  const issued = Number(issuedAt);
  if (!Number.isSafeInteger(issued)) return { ok: false, reason: "malformed" };
  // `issued > now` catches a clock-skewed or hand-crafted future timestamp,
  // which would otherwise buy an attacker an arbitrarily long-lived token.
  if (issued > now || now - issued > ttlMs) return { ok: false, reason: "expired" };

  return { ok: true };
}
