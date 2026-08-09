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
 * and refused for any production build, where it never is. Failing the build is
 * the cheapest possible moment to catch it.
 *
 * The guard used to fire only on Vercel. That left the container build — the
 * one this project actually deploys with — falling through to the fallback and
 * shipping `http://localhost:4000` to every visitor, which is precisely the
 * failure described above. The condition is the *kind of build*, not the host.
 *
 * Exported for the test: this is a build-time decision with no runtime second
 * chance, so it is worth asserting directly rather than inferring from a bundle.
 */
export function resolveApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  // Vercel sets VERCEL=1 on every build and runtime, including previews.
  const isProductionBuild = process.env.NODE_ENV === "production";
  if (isProductionBuild || process.env.VERCEL) {
    throw new Error(
      "NEXT_PUBLIC_API_URL is not set. Next inlines it at build time, so " +
        "without it the deployed bundle points every request at " +
        "http://localhost:4000 — each visitor's browser calling their own " +
        "machine. Pass it as a build argument (Docker) or set it in the " +
        "project's environment variables (Vercel), then rebuild.",
    );
  }

  return "http://localhost:4000";
}

export const API_BASE_URL = resolveApiBaseUrl();

/**
 * The base URL for fetches made by the *server*, which is not always the same
 * address the browser uses.
 *
 * In a container the two genuinely differ: the browser resolves the public
 * hostname through DNS and the reverse proxy, while the web server sits on an
 * internal network where that hostname may not resolve at all — and where
 * `localhost` is the web container itself, not the API. The public storefront
 * returned 500 with ECONNREFUSED for exactly that reason; the dev server hid it
 * because there `localhost:4000` really is the API.
 *
 * `API_INTERNAL_URL` is read at runtime, not inlined, so it can be changed with
 * a restart rather than a rebuild. Unset — Vercel, local development — the
 * public URL is the only address and is correct.
 */
export function resolveServerApiBaseUrl(): string {
  const internal = process.env.API_INTERNAL_URL?.trim();
  if (internal) return internal.replace(/\/+$/, "");
  return resolveApiBaseUrl();
}

export const SERVER_API_BASE_URL = resolveServerApiBaseUrl();

/** Where the browser is sent to start Google sign-in. */
export const authUrl = `${API_BASE_URL}/auth/google`;

/** Where the browser is sent to clear its session. */
export const logoutUrl = `${API_BASE_URL}/auth/logout`;
