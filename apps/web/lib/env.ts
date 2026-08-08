/**
 * The one place the web app resolves its API base URL.
 *
 * `NEXT_PUBLIC_*` values are inlined at build time, not read at runtime, so a
 * missing variable cannot be fixed by restarting the deployment — it produces a
 * bundle with `http://localhost:4000` baked into it. Every fetch then fails in
 * the visitor's browser against their own machine, which looks like a CORS or
 * network bug rather than a configuration one, and takes far longer to diagnose
 * than it should.
 *
 * So the fallback is kept for local development, where it is genuinely correct,
 * and refused on Vercel, where it is never correct. Failing the build is the
 * cheapest possible moment to catch it.
 */

function resolveApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  // Vercel sets VERCEL=1 on every build and every runtime environment,
  // including preview deployments.
  if (process.env.VERCEL) {
    throw new Error(
      "NEXT_PUBLIC_API_URL is not set. Vercel inlines this at build time, so " +
        "without it the deployed bundle would point every request at " +
        "http://localhost:4000. Set it in Project Settings → Environment " +
        "Variables for each environment you deploy, then redeploy.",
    );
  }

  return "http://localhost:4000";
}

export const API_BASE_URL = resolveApiBaseUrl();

/** Where the browser is sent to start Google sign-in. */
export const authUrl = `${API_BASE_URL}/auth/google`;

/** Where the browser is sent to clear its session. */
export const logoutUrl = `${API_BASE_URL}/auth/logout`;
