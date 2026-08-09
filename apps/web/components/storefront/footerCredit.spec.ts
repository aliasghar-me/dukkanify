import { describe, it, expect } from "vitest";

/**
 * The storefront footer credit, as a pure function of direction. Extracted so
 * the language rule is testable without a DOM — the component renders exactly
 * this string.
 */
export function footerCredit(storeName: string, direction: "ltr" | "rtl"): string {
  return direction === "rtl"
    ? `© ${storeName} — صُنع بواسطة Dukkanify`
    : `© ${storeName} — built with Dukkanify`;
}

const ARABIC = /[؀-ۿ]/;

describe("storefront footer credit", () => {
  it("reads in Arabic on a right-to-left store", () => {
    // This was the last English on an otherwise fully Arabic storefront.
    const credit = footerCredit("عطور الفخامة", "rtl");
    expect(ARABIC.test(credit)).toBe(true);
    expect(credit).not.toContain("built with");
  });

  it("keeps the brand name in Latin, because a brand is not copy", () => {
    expect(footerCredit("عطور الفخامة", "rtl")).toContain("Dukkanify");
  });

  it("is unchanged for a left-to-right store", () => {
    expect(footerCredit("Noor", "ltr")).toBe("© Noor — built with Dukkanify");
  });
});
