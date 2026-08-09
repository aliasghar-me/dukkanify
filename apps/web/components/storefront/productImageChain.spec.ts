import { describe, it, expect } from "vitest";

/**
 * The fallback order a product image walks (§7): the product's own photograph,
 * then the curated catalogue entry, then the gradient. Extracted as a pure
 * function because the ordering — not the JSX — is the thing that has to be
 * right, and this suite runs without a DOM.
 */
export function imageCandidates(
  imageUrl: string | undefined,
  catalogue: string | null,
): string[] {
  const candidates = [imageUrl, catalogue].filter(
    (c): c is string => typeof c === "string" && c.length > 0,
  );
  return [...new Set(candidates)];
}

const AI = "https://cdn.example.com/ai-oud.jpg";
const CATALOGUE = "https://cdn.stocksnap.io/img-thumbs/960w/ABC.jpg";

describe("product image fallback chain", () => {
  it("prefers the product's own photograph", () => {
    expect(imageCandidates(AI, CATALOGUE)[0]).toBe(AI);
  });

  it("keeps the catalogue photo as the second chance", () => {
    // A store carrying its own URLs still gets real photography when one rots.
    expect(imageCandidates(AI, CATALOGUE)).toEqual([AI, CATALOGUE]);
  });

  it("falls straight to the catalogue when the product has no URL", () => {
    expect(imageCandidates(undefined, CATALOGUE)).toEqual([CATALOGUE]);
  });

  it("ends empty — the gradient — when neither exists", () => {
    expect(imageCandidates(undefined, null)).toEqual([]);
  });

  it("does not spend its second chance re-requesting the URL that just failed", () => {
    expect(imageCandidates(CATALOGUE, CATALOGUE)).toEqual([CATALOGUE]);
  });

  it("ignores an empty string, which is not a photograph", () => {
    expect(imageCandidates("", CATALOGUE)).toEqual([CATALOGUE]);
  });
});
