import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

/**
 * Tests for the web app's logic — the mappers and transforms that decide what
 * the merchant sees, the API client's error contract, and the history stack
 * behind undo/redo.
 *
 * The `@/` alias mirrors tsconfig's paths so test files import exactly as the
 * app does.
 *
 * `jsdom` is here for the hooks, not for rendering pages: `useHistory` is the
 * one piece of state whose invariants are genuinely subtle (coalescing a run of
 * keystrokes into a single undo step), and testing that without React would
 * mean testing a copy of it rather than the thing itself. Component rendering
 * is still not covered here.
 */
export default defineConfig({
  resolve: {
    alias: { "@": resolve(__dirname, ".") },
  },
  test: {
    environment: "jsdom",
    include: ["**/*.spec.ts", "**/*.spec.tsx"],
    exclude: ["node_modules/**", ".next/**"],
  },
});
