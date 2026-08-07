/**
 * Auth configuration resolved from the environment, in one place.
 *
 * `.env.example` ships the Google keys as empty strings, so a `??` fallback is
 * not enough — an empty `clientID` makes passport-oauth2 throw at construction
 * and takes the whole API down on boot. We treat blank as "not configured" and
 * register the strategy conditionally instead.
 */

function present(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export interface GoogleOAuthConfig {
  clientID: string;
  clientSecret: string;
  callbackURL: string;
}

export function googleOAuthConfig(): GoogleOAuthConfig | null {
  const clientID = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!present(clientID) || !present(clientSecret)) return null;

  return {
    clientID,
    clientSecret,
    callbackURL:
      process.env.GOOGLE_CALLBACK_URL ?? "http://localhost:4000/auth/google/callback",
  };
}

export function isGoogleOAuthConfigured(): boolean {
  return googleOAuthConfig() !== null;
}

/**
 * Dev-only password-less login, so the app is demoable before anyone has Google
 * credentials. Double-gated: it must be explicitly switched on AND never in
 * production, so it cannot ship live by forgetting a single variable.
 */
export function isDevLoginEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" && process.env.ENABLE_DEV_LOGIN === "true"
  );
}
