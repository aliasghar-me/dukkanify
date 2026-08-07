import { defineConfig } from "vitest/config";

/**
 * These are unit tests: services are constructed directly with stubbed
 * collaborators rather than through `Test.createTestingModule`. That keeps the
 * suite fast and dependency-free (no database, no provider, no DI container),
 * and it tests the logic rather than the wiring. The wiring is covered by the
 * CI job that boots the built application against a real Postgres.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.spec.ts"],
    env: {
      NODE_ENV: "test",
      // `env()` validates at import time. Nothing here is dialled or connected
      // to — the tests never touch a network or a database — but the shape has
      // to be valid for the module to load.
      DATABASE_URL: "postgresql://dukkanify:dukkanify@localhost:5432/dukkanify_test",
      JWT_SECRET: "test-secret-not-used-outside-the-test-suite-0123456789",
      AI_PROVIDER: "mock",
    },
  },
});
