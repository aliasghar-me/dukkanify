import { describe, it, expect, afterEach, vi } from "vitest";
import { resolveApiBaseUrl, resolveServerApiBaseUrl } from "./env";

/**
 * `NEXT_PUBLIC_*` is inlined at build time, so a missing value cannot be fixed
 * by restarting the deployment — the wrong URL is already compiled into the
 * bundle every visitor downloads. The build is therefore the only moment this
 * can be caught, and the guard has to cover every production build, not one
 * hosting provider.
 */
const ORIGINAL = { ...process.env };
afterEach(() => {
  process.env = { ...ORIGINAL };
  vi.unstubAllEnvs();
});

describe("resolveApiBaseUrl", () => {
  it("uses the configured URL", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api-dukkanify.example.com");
    expect(resolveApiBaseUrl()).toBe("https://api-dukkanify.example.com");
  });

  it("strips a trailing slash, so paths do not double up", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example.com/");
    expect(resolveApiBaseUrl()).toBe("https://api.example.com");
  });

  it("falls back to localhost in development, where that is correct", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", "");
    expect(resolveApiBaseUrl()).toBe("http://localhost:4000");
  });

  it("refuses a production build with no API URL", () => {
    // The regression. The guard only fired on Vercel, so `docker build` with
    // the variable unset produced a bundle pointing at http://localhost:4000 —
    // every visitor's browser then calling their own machine, which presents
    // as a CORS or network fault rather than a configuration one.
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "");
    expect(() => resolveApiBaseUrl()).toThrow(/NEXT_PUBLIC_API_URL/);
  });

  it("still refuses a Vercel build with no API URL", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", "1");
    expect(() => resolveApiBaseUrl()).toThrow(/NEXT_PUBLIC_API_URL/);
  });

  it("names the variable in the error, so the fix is obvious from the log", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => resolveApiBaseUrl()).toThrow(/localhost:4000/);
  });
});

describe("resolveServerApiBaseUrl", () => {
  it("prefers an internal address when one is configured", () => {
    // Server-side fetches run inside the web container, where the public
    // hostname either does not resolve or hairpins back out through the
    // reverse proxy. The service name on the container network is both
    // reachable and faster.
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api-dukkanify.aliasghar.me");
    vi.stubEnv("API_INTERNAL_URL", "http://api:4000");
    expect(resolveServerApiBaseUrl()).toBe("http://api:4000");
  });

  it("falls back to the public URL when there is no internal one", () => {
    // Vercel and local development both have no container network; the public
    // URL is the only address, and it works.
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api-dukkanify.aliasghar.me");
    vi.stubEnv("API_INTERNAL_URL", "");
    expect(resolveServerApiBaseUrl()).toBe("https://api-dukkanify.aliasghar.me");
  });

  it("strips a trailing slash on the internal address too", () => {
    vi.stubEnv("API_INTERNAL_URL", "http://api:4000/");
    expect(resolveServerApiBaseUrl()).toBe("http://api:4000");
  });

  it("regression: a containerised server must not fetch its own localhost", () => {
    // The storefront returned 500 in the container stack with ECONNREFUSED —
    // the web server was calling localhost:4000, which inside its own
    // container is itself. The dev server hid this because there localhost
    // genuinely is the API.
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api-dukkanify.aliasghar.me");
    vi.stubEnv("API_INTERNAL_URL", "http://api:4000");
    expect(resolveServerApiBaseUrl()).not.toContain("localhost");
  });
});
