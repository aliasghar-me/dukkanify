import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

/**
 * Tests for the web app's pure logic — the mappers and transforms that decide
 * what the merchant sees, and that are worth pinning without a browser.
 *
 * The `@/` alias mirrors tsconfig's paths so test files import exactly as the
 * app does. No jsdom: component rendering is not covered here, so pulling in a
 * DOM would cost startup time for nothing.
 */
export default defineConfig({
  resolve: {
    alias: { "@": resolve(__dirname, ".") },
  },
  test: {
    environment: "node",
    include: ["**/*.spec.ts"],
    exclude: ["node_modules/**", ".next/**"],
  },
});
