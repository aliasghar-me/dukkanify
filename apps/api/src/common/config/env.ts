import { z } from "zod";

/**
 * Environment contract.
 * ---------------------
 * The same idea as the StoreDefinition contract, applied to configuration: the
 * process environment is untrusted input, so it is parsed once at boot rather
 * than read ad-hoc with `??` fallbacks scattered through the code. A missing or
 * unsafe value fails the process immediately with a readable message instead of
 * surfacing as a 500 on the first request that happens to need it.
 */

const DEV_JWT_SECRET = "change-me-in-production";

/** Vendors with a registered AiProvider implementation. See AiModule. */
const AI_PROVIDERS = ["anthropic", "openai", "gemini", "mock"] as const;

const booleanish = z
  .enum(["true", "false", "1", "0"])
  .transform((v) => v === "true" || v === "1");

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

    API_PORT: z.coerce.number().int().positive().default(4000),
    WEB_ORIGIN: z.string().url().default("http://localhost:3000"),

    JWT_SECRET: z.string().min(1).default(DEV_JWT_SECRET),
    SESSION_TTL_DAYS: z.coerce.number().int().positive().max(90).default(7),

    // Cookies must be `SameSite=None; Secure` when the API and web app live on
    // different sites (the production topology); `lax` is right for localhost.
    COOKIE_SAMESITE: z.enum(["lax", "strict", "none"]).default("lax"),
    COOKIE_SECURE: booleanish.optional(),
    COOKIE_DOMAIN: z.string().min(1).optional(),

    GOOGLE_CLIENT_ID: z.string().default(""),
    GOOGLE_CLIENT_SECRET: z.string().default(""),
    GOOGLE_CALLBACK_URL: z
      .string()
      .url()
      .default("http://localhost:4000/auth/google/callback"),
    /** Local-only demo sign-in. Forced off in production by `auth.config.ts`. */
    ENABLE_DEV_LOGIN: booleanish.default("false"),

    AI_PROVIDER: z.enum(AI_PROVIDERS).default("mock"),
    /**
     * Optional second vendor, tried when the primary is unreachable, timing out
     * or rate-limited. Composed into a chain in AiModule.
     */
    // `.env` files express "unset" as an empty string, which is not a member of
    // the enum — so it is normalised to undefined rather than failing the boot.
    AI_FALLBACK_PROVIDER: z.preprocess(
      (v) => (v === "" ? undefined : v),
      z.enum(AI_PROVIDERS).optional(),
    ),
    ANTHROPIC_API_KEY: z.string().default(""),
    ANTHROPIC_MODEL: z.string().default("claude-sonnet-5"),
    OPENAI_API_KEY: z.string().default(""),
    OPENAI_MODEL: z.string().default("gpt-4o"),
    GEMINI_API_KEY: z.string().default(""),
    GEMINI_MODEL: z.string().default("gemini-2.5-flash"),
    /** Hard ceiling on a single provider call, in milliseconds. */
    AI_TIMEOUT_MS: z.coerce.number().int().positive().max(300_000).default(90_000),

    /**
     * Shared rate-limit storage. Optional: unset means the in-process Map,
     * which is correct on exactly one instance and silently multiplies every
     * limit by the replica count on more than one.
     *
     * Not a boot requirement even in production, because a single-container
     * deployment is a legitimate topology and refusing to start would be wrong
     * for it. `ThrottlingModule` warns loudly instead.
     */
    REDIS_URL: z.preprocess(
      (v) => (v === "" ? undefined : v),
      z.string().url().optional(),
    ),

    /** Generation is the expensive endpoint; it gets its own tighter budget. */
    RATE_LIMIT_GENERATE_PER_MIN: z.coerce.number().int().positive().default(5),
    RATE_LIMIT_GLOBAL_PER_MIN: z.coerce.number().int().positive().default(120),

    LOG_LEVEL: z.enum(["debug", "log", "warn", "error"]).default("log"),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;

    // Production-only invariants. These are the failures that turn a demo into
    // an incident, so they are refusals to boot rather than warnings.
    if (env.JWT_SECRET === DEV_JWT_SECRET || env.JWT_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["JWT_SECRET"],
        message:
          "JWT_SECRET must be set to a unique value of at least 32 characters in production (openssl rand -hex 32)",
      });
    }
    // Every selected vendor — primary or fallback — needs its credential, or
    // the "fallback" is just a slower way to fail.
    for (const vendor of [env.AI_PROVIDER, env.AI_FALLBACK_PROVIDER]) {
      if (vendor === "anthropic" && !env.ANTHROPIC_API_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ANTHROPIC_API_KEY"],
          message: "ANTHROPIC_API_KEY is required when Anthropic is selected",
        });
      }
      if (vendor === "openai" && !env.OPENAI_API_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["OPENAI_API_KEY"],
          message: "OPENAI_API_KEY is required when OpenAI is selected",
        });
      }
      if (vendor === "gemini" && !env.GEMINI_API_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["GEMINI_API_KEY"],
          message: "GEMINI_API_KEY is required when Gemini is selected",
        });
      }
    }
    if (env.AI_PROVIDER === "mock") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["AI_PROVIDER"],
        message:
          "AI_PROVIDER=mock returns a canned store and must not be used in production",
      });
    }
    if (env.COOKIE_SAMESITE === "none" && env.COOKIE_SECURE === false) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["COOKIE_SECURE"],
        message: "COOKIE_SAMESITE=none requires COOKIE_SECURE=true",
      });
    }
    if (env.ENABLE_DEV_LOGIN) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ENABLE_DEV_LOGIN"],
        message: "ENABLE_DEV_LOGIN must not be enabled in production",
      });
    }
  });

export type Env = z.infer<typeof EnvSchema>;

/**
 * Parses an environment object. Nest's ConfigModule calls this via `validate`,
 * so a bad environment aborts startup before any module is instantiated —
 * failing at boot rather than on the first request that needs the bad value.
 */
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = EnvSchema.safeParse(raw);
  if (result.success) return result.data;

  const details = result.error.issues
    .map((i) => `  - ${i.path.join(".") || "<root>"}: ${i.message}`)
    .join("\n");
  throw new Error(`Invalid environment configuration:\n${details}`);
}

let cached: Env | null = null;

/**
 * The validated environment, parsed once per process.
 *
 * Modules read configuration through this rather than touching `process.env`,
 * so defaults live in exactly one place and every consumer gets the same
 * coerced types (numbers as numbers, booleans as booleans).
 */
export function env(): Env {
  cached ??= validateEnv(process.env as Record<string, unknown>);
  return cached;
}

/** Test seam: forces the next `env()` call to re-read `process.env`. */
export function resetEnvCache(): void {
  cached = null;
}

/** Session cookie options, derived once so login and logout can never drift. */
export function sessionCookieOptions(env: Env): {
  httpOnly: true;
  sameSite: "lax" | "strict" | "none";
  secure: boolean;
  path: "/";
  domain?: string;
} {
  return {
    // The session token is never readable from client JavaScript, which is what
    // keeps an XSS bug from becoming an account takeover.
    httpOnly: true,
    sameSite: env.COOKIE_SAMESITE,
    secure: env.COOKIE_SECURE ?? env.NODE_ENV === "production",
    path: "/",
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}
