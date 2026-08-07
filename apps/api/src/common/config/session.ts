/**
 * The session cookie name, in one place.
 *
 * It is referenced by the auth controller (set/clear), the JWT strategy (read)
 * and the rate limiter (identify) — three modules that must never disagree, and
 * would silently log everyone out or de-anonymise nobody if they did.
 */
export const SESSION_COOKIE = "dukkanify_session";
