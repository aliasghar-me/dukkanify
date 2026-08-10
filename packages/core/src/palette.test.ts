import { describe, it, expect } from "vitest";
import { AA_BODY_CONTRAST, AA_LARGE_CONTRAST, contrastRatio } from "./contrast";
import { correctPalette, isHexColor, type CorrectablePalette } from "./palette";

/**
 * The two failing palettes here are real: both were live on production and both
 * were found by auditing existing stores against the contrast rule. They are the
 * regression cases — not invented examples.
 */
const READABLE: CorrectablePalette = {
  primary: "#C8A24B",
  secondary: "#1B1B1B",
  background: "#FFFFFF",
  foreground: "#111111",
  accent: "#8A6D3B",
};

/** Hue and saturation of a hex colour, for asserting what correction preserved. */
function hueSat(hex: string): { h: number; s: number } {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0 };
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let hue: number;
  if (max === r) hue = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) hue = ((b - r) / d + 2) / 6;
  else hue = ((r - g) / d + 4) / 6;
  return { h: hue * 360, s };
}

describe("correctPalette — a generated store must be readable", () => {
  it("fixes the white-on-near-white store that shipped", () => {
    // emirati-elegance, live on production: every product name invisible.
    const corrected = correctPalette({
      ...READABLE,
      background: "#EFEDED",
      foreground: "#FFFFFF",
    });

    expect(contrastRatio("#FFFFFF", "#EFEDED")).toBeLessThan(AA_BODY_CONTRAST);
    expect(
      contrastRatio(corrected.foreground, corrected.background),
    ).toBeGreaterThanOrEqual(AA_BODY_CONTRAST);
  });

  it("fixes an accent that misses the large-text floor", () => {
    // gentleearth-skincare, live on production: peach accent at 2.20:1.
    const corrected = correctPalette({
      ...READABLE,
      background: "#ffffff",
      accent: "#d8a47f",
    });

    expect(contrastRatio("#d8a47f", "#ffffff")).toBeLessThan(AA_LARGE_CONTRAST);
    expect(contrastRatio(corrected.accent, corrected.background)).toBeGreaterThanOrEqual(
      AA_LARGE_CONTRAST,
    );
  });

  it("keeps the peach a peach — hue and saturation survive correction", () => {
    // The whole point. Meeting AA by desaturating a brand colour into grey is
    // solving accessibility by deleting the design.
    const before = "#d8a47f";
    const corrected = correctPalette({
      ...READABLE,
      background: "#ffffff",
      accent: before,
    });

    const a = hueSat(before);
    const b = hueSat(corrected.accent);
    expect(Math.abs(a.h - b.h)).toBeLessThan(2);
    expect(Math.abs(a.s - b.s)).toBeLessThan(0.06);
  });

  it("leaves a palette that already passes completely alone", () => {
    // Correction must be a no-op on good input, or every regeneration would
    // drift the merchant's colours a little further each time.
    expect(correctPalette(READABLE)).toEqual(READABLE);
  });

  it("is idempotent", () => {
    const once = correctPalette({
      ...READABLE,
      background: "#EFEDED",
      foreground: "#FFFFFF",
      accent: "#d8a47f",
    });
    expect(correctPalette(once)).toEqual(once);
  });

  it("lightens against a dark background instead of darkening", () => {
    // A one-directional corrector would walk the wrong way here and never
    // arrive; the text has to move away from the background, not toward black.
    const corrected = correctPalette({
      ...READABLE,
      background: "#111111",
      foreground: "#222222",
    });

    expect(
      contrastRatio(corrected.foreground, corrected.background),
    ).toBeGreaterThanOrEqual(AA_BODY_CONTRAST);
    // Moved lighter than it started.
    expect(corrected.foreground.toLowerCase()).not.toBe("#222222");
    expect(contrastRatio(corrected.foreground, "#000000")).toBeGreaterThan(
      contrastRatio("#222222", "#000000"),
    );
  });

  it("never touches background, primary or secondary", () => {
    // background is the largest area on the page and the most deliberate
    // choice; primary is a button fill that carries its own label, and the
    // canonical Emirati gold is 2.41:1 on white — holding it to a text
    // threshold would reject the brand to fix a problem it does not have.
    const corrected = correctPalette({
      ...READABLE,
      background: "#EFEDED",
      foreground: "#FFFFFF",
    });

    expect(corrected.background).toBe("#EFEDED");
    expect(corrected.primary).toBe(READABLE.primary);
    expect(corrected.secondary).toBe(READABLE.secondary);
  });

  it("produces a readable result for any background, including mid-tones", () => {
    // Mid-greys are the hard case: neither black nor white clears 4.5:1 by a
    // wide margin, and a naive corrector can fail to find either.
    for (const background of ["#808080", "#777777", "#8a8a8a", "#000000", "#ffffff"]) {
      const corrected = correctPalette({
        ...READABLE,
        background,
        foreground: background,
      });
      expect(contrastRatio(corrected.foreground, background)).toBeGreaterThanOrEqual(
        AA_BODY_CONTRAST,
      );
    }
  });
});

describe("isHexColor", () => {
  it("accepts the forms the contract allows and rejects the rest", () => {
    expect(isHexColor("#fff")).toBe(true);
    expect(isHexColor("#C8A24B")).toBe(true);
    expect(isHexColor("red")).toBe(false);
    expect(isHexColor("#12345")).toBe(false);
    expect(isHexColor(null)).toBe(false);
    expect(isHexColor(undefined)).toBe(false);
  });
});
