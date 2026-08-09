import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { APP_NAV } from "./nav-items";
import { en } from "@/lib/i18n/dictionaries";

/**
 * The navigation is the one place in the app that promises a destination
 * exists. A renamed or deleted route leaves a link that 404s, and nothing else
 * in the build would notice — `href` is just a string to TypeScript.
 */
describe("authenticated navigation", () => {
  const appDir = join(__dirname, "..", "..", "app");

  it("points every item at a route that exists on disk", () => {
    for (const item of APP_NAV) {
      const segment = item.href.replace(/^\//, "");
      expect(
        existsSync(join(appDir, segment, "page.tsx")),
        `${item.href} has no page.tsx`,
      ).toBe(true);
    }
  });

  it("labels every item with a key the dictionary defines", () => {
    // The type already guarantees this; the assertion guards the case where a
    // key is deleted from the dictionary and the nav is the last consumer.
    for (const item of APP_NAV) {
      expect(en[item.key], `${item.href} label`).toBeTruthy();
    }
  });

  it("has no duplicate destinations", () => {
    // Two items with the same href both light up as active, which makes the
    // current-page indicator meaningless.
    const hrefs = APP_NAV.map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("uses absolute paths, so the target does not depend on the current route", () => {
    for (const item of APP_NAV) {
      expect(item.href.startsWith("/")).toBe(true);
    }
  });
});
