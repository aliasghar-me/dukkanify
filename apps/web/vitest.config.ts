import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

/**
 * Tests for the web app's logic — the mappers and transforms that decide what
 * the merchant sees, the API client's error contract, and the state machine
 * behind undo/redo.
 *
 * The `@/` alias mirrors tsconfig's paths so test files import exactly as the
 * app does.
 *
 * **No jsdom, deliberately.** Rendering hooks under a DOM shim was tried and
 * reverted: jsdom 30 pulls an undici that needs a newer Node than CI pins, so
 * the suite passed locally and failed on the runner. Rather than swap in
 * another DOM library with the same unverifiable risk, `useHistory` was split
 * so its transitions are pure functions the hook itself calls — see
 * `components/builder/history.ts`. The tests exercise the real code path
 * without needing a browser environment to exist at all.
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
