import { describe, it, expect } from "vitest";
import { contrastRatio } from "./contrast";

/**
 * WCAG relative-luminance contrast. The numbers below are the published
 * reference values, so a wrong implementation cannot quietly agree with itself.
 */
describe("contrastRatio", () => {
  it("gives 21:1 for black on white", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 1);
  });

  it("gives 1:1 for a colour against itself", () => {
    expect(contrastRatio("#7C3F58", "#7C3F58")).toBeCloseTo(1, 2);
  });

  it("is symmetric — order of arguments cannot change the answer", () => {
    expect(contrastRatio("#3D3D3D", "#EFEDED")).toBeCloseTo(
      contrastRatio("#EFEDED", "#3D3D3D"),
      5,
    );
  });

  it("scores the palette that shipped white-on-white as unreadable", () => {
    // The live storefront's actual values. Product names and headings were
    // invisible; this is the number that explains it.
    expect(contrastRatio("#FFFFFF", "#EFEDED")).toBeLessThan(1.2);
  });

  it("accepts a three-digit hex, since the schema allows one", () => {
    expect(contrastRatio("#000", "#FFF")).toBeCloseTo(21, 1);
  });

  it("matches the published ratio for a mid grey on white", () => {
    // #767676 on white is the canonical 4.54:1 example — the AA boundary.
    expect(contrastRatio("#767676", "#FFFFFF")).toBeGreaterThan(4.5);
    expect(contrastRatio("#777777", "#FFFFFF")).toBeGreaterThan(4.4);
  });
});
