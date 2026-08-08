import { describe, it, expect } from "vitest";
import { validateEnv, sessionCookieOptions } from "./env";

const BASE = {
  DATABASE_URL: "postgresql://u:p@localhost:5432/db",
  JWT_SECRET: "a".repeat(48),
};

/**
 * A production environment that is valid for reasons unrelated to the assertion
 * under test — production additionally requires a real AI vendor and its key,
 * so a test about cookies has to satisfy that too.
 */
const PRODUCTION = {
  ...BASE,
  NODE_ENV: "production",
  AI_PROVIDER: "anthropic",
  ANTHROPIC_API_KEY: "sk-ant-test",
};

function catchError(fn: () => unknown): Error | null {
  try {
    fn();
    return null;
  } catch (error) {
    return error as Error;
  }
}

describe("environment validation", () => {
  it("fills in safe defaults for a local development install", () => {
    const env = validateEnv({ ...BASE });
    expect(env.NODE_ENV).toBe("development");
    expect(env.API_PORT).toBe(4000);
    expect(env.AI_PROVIDER).toBe("mock");
    expect(env.COOKIE_SAMESITE).toBe("lax");
  });

  it("refuses to start without a database URL", () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it("coerces numeric variables so consumers never compare strings", () => {
    const env = validateEnv({ ...BASE, API_PORT: "8080", AI_TIMEOUT_MS: "30000" });
    expect(env.API_PORT).toBe(8080);
    expect(env.AI_TIMEOUT_MS).toBe(30_000);
  });

  it("reports every field problem at once rather than one per restart", () => {
    const error = catchError(() =>
      validateEnv({ API_PORT: "not-a-number", WEB_ORIGIN: "not-a-url" }),
    );

    // All three surface together, so a misconfigured deploy is fixed in one
    // pass instead of one restart per variable.
    expect(error?.message).toContain("DATABASE_URL");
    expect(error?.message).toContain("API_PORT");
    expect(error?.message).toContain("WEB_ORIGIN");
  });

  it("only reaches the cross-field production rules once the fields are valid", () => {
    // Zod runs `superRefine` after the object parse succeeds, so a missing
    // DATABASE_URL masks the production JWT check. That is the right order —
    // the second pass would otherwise report nonsense derived from bad input —
    // but it means fixing one round of errors can reveal another.
    const first = catchError(() =>
      validateEnv({ NODE_ENV: "production", JWT_SECRET: "short" }),
    );
    expect(first?.message).toContain("DATABASE_URL");
    expect(first?.message).not.toContain("at least 32 characters");

    const second = catchError(() =>
      validateEnv({ ...BASE, NODE_ENV: "production", JWT_SECRET: "short" }),
    );
    expect(second?.message).toContain("JWT_SECRET");
  });
});

describe("production-only invariants", () => {
  const PROD = { ...BASE, NODE_ENV: "production" };

  it("rejects the placeholder JWT secret", () => {
    expect(() => validateEnv({ ...PROD, JWT_SECRET: "change-me-in-production" })).toThrow(
      /JWT_SECRET/,
    );
  });

  it("rejects a JWT secret shorter than 32 characters", () => {
    expect(() => validateEnv({ ...PROD, JWT_SECRET: "a".repeat(31) })).toThrow(
      /JWT_SECRET/,
    );
  });

  it("rejects AI_PROVIDER=anthropic without an API key", () => {
    expect(() => validateEnv({ ...PROD, AI_PROVIDER: "anthropic" })).toThrow(
      /ANTHROPIC_API_KEY/,
    );
  });

  it("rejects the dev-login backdoor", () => {
    expect(() => validateEnv({ ...PROD, ENABLE_DEV_LOGIN: "true" })).toThrow(
      /ENABLE_DEV_LOGIN/,
    );
  });

  it("rejects SameSite=None without Secure, which browsers would drop anyway", () => {
    expect(() =>
      validateEnv({ ...PROD, COOKIE_SAMESITE: "none", COOKIE_SECURE: "false" }),
    ).toThrow(/COOKIE_SECURE/);
  });

  it("accepts a correctly configured production environment", () => {
    expect(() =>
      validateEnv({
        ...PROD,
        AI_PROVIDER: "anthropic",
        ANTHROPIC_API_KEY: "sk-ant-example",
        COOKIE_SAMESITE: "none",
        COOKIE_SECURE: "true",
        WEB_ORIGIN: "https://dukkanify.ae",
      }),
    ).not.toThrow();
  });
});

describe("AI provider configuration", () => {
  it("treats a blank fallback as no fallback rather than a bad value", () => {
    // `.env` files spell "unset" as an empty string, which is not an enum member.
    const env = validateEnv({ ...BASE, AI_FALLBACK_PROVIDER: "" });
    expect(env.AI_FALLBACK_PROVIDER).toBeUndefined();
  });

  it("accepts a two-vendor chain", () => {
    const env = validateEnv({
      ...PRODUCTION,
      AI_FALLBACK_PROVIDER: "openai",
      OPENAI_API_KEY: "sk-openai-test",
    });
    expect(env.AI_FALLBACK_PROVIDER).toBe("openai");
  });

  it("refuses a fallback vendor whose key is missing", () => {
    // Otherwise the "fallback" is just a slower way to fail during an outage —
    // the worst possible moment to discover it.
    const error = catchError(() =>
      validateEnv({ ...PRODUCTION, AI_FALLBACK_PROVIDER: "openai" }),
    );
    expect(error?.message).toMatch(/OPENAI_API_KEY/);
  });

  it("accepts Gemini as a primary vendor", () => {
    const env = validateEnv({
      ...PRODUCTION,
      AI_PROVIDER: "gemini",
      GEMINI_API_KEY: "gemini-test-key",
    });
    expect(env.AI_PROVIDER).toBe("gemini");
    expect(env.GEMINI_MODEL).toBe("gemini-2.5-flash");
  });

  it("refuses Gemini without its key", () => {
    // Same rule as the other two vendors: a selected provider with no
    // credential fails at boot, not on the first merchant's first prompt.
    const error = catchError(() => validateEnv({ ...PRODUCTION, AI_PROVIDER: "gemini" }));
    expect(error?.message).toMatch(/GEMINI_API_KEY/);
  });

  it("refuses to serve the canned mock store in production", () => {
    const error = catchError(() =>
      validateEnv({ ...BASE, NODE_ENV: "production", AI_PROVIDER: "mock" }),
    );
    expect(error?.message).toMatch(/must not be used in production/);
  });
});

describe("session cookie options", () => {
  it("is always httpOnly, so client JavaScript can never read the session", () => {
    const options = sessionCookieOptions(validateEnv({ ...BASE }));
    expect(options.httpOnly).toBe(true);
  });

  it("is insecure only outside production", () => {
    expect(sessionCookieOptions(validateEnv({ ...BASE })).secure).toBe(false);
    expect(sessionCookieOptions(validateEnv({ ...PRODUCTION })).secure).toBe(true);
  });

  it("honours an explicit override for a TLS-terminating proxy in development", () => {
    const options = sessionCookieOptions(validateEnv({ ...BASE, COOKIE_SECURE: "true" }));
    expect(options.secure).toBe(true);
  });

  it("pins the path so logout clears exactly the cookie login set", () => {
    expect(sessionCookieOptions(validateEnv({ ...BASE })).path).toBe("/");
  });
});
