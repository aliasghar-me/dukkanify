import { describe, it, expect } from "vitest";
import { z } from "zod";
import { isLanguagePair, languageOf, localized, pair, pick, t } from "./localized";

/**
 * The widening is only safe if a plain string keeps behaving exactly as before.
 * Most of what follows tests that nothing changed for single-language data,
 * because that is what the 43 files importing this contract still rely on.
 */
describe("localized() schema", () => {
  const headline = localized(z.string().min(1).max(120));

  it("still accepts a plain string", () => {
    // The whole point of the union: existing stores stay valid.
    expect(headline.safeParse("Pure Water. Elevated.").success).toBe(true);
  });

  it("accepts a language pair", () => {
    const value = { en: "Pure Water. Elevated.", ar: "ماء نقي. بمستوى أرقى." };
    expect(headline.safeParse(value).success).toBe(true);
  });

  it("applies the inner rule to both languages, not just English", () => {
    // A length limit that only held for one language would be no limit at all —
    // the Arabic would be free to break the layout the rule exists to protect.
    const tooLongArabic = { en: "Short", ar: "ط".repeat(121) };
    expect(headline.safeParse(tooLongArabic).success).toBe(false);

    const tooLongEnglish = { en: "x".repeat(121), ar: "قصير" };
    expect(headline.safeParse(tooLongEnglish).success).toBe(false);
  });

  it("rejects a half pair", () => {
    // Bilingual means both. One key present is a generation bug, not a store.
    expect(headline.safeParse({ en: "Only English" }).success).toBe(false);
    expect(headline.safeParse({ ar: "عربية فقط" }).success).toBe(false);
  });

  it("rejects an empty string in either language", () => {
    expect(headline.safeParse({ en: "", ar: "نص" }).success).toBe(false);
  });
});

describe("t()", () => {
  const value = pair("Explore Collection", "تصفح المجموعة");

  it("returns the language the locale asks for", () => {
    expect(t(value, "ar-AE")).toBe("تصفح المجموعة");
    expect(t(value, "en-AE")).toBe("Explore Collection");
  });

  it("accepts a bare language as well as a locale", () => {
    expect(t(value, "ar")).toBe("تصفح المجموعة");
    expect(t(value, "en")).toBe("Explore Collection");
  });

  it("passes a plain string through unchanged, whatever the locale", () => {
    // Single-language stores must render identically after the widening.
    expect(t("Explore Collection", "ar-AE")).toBe("Explore Collection");
    expect(t("Explore Collection", "en-AE")).toBe("Explore Collection");
  });

  it("falls back to the other language rather than rendering nothing", () => {
    // A half-translated store should show the sentence it has. A blank heading
    // ships a developer's problem to a shopper.
    expect(t({ en: "Only English", ar: "" }, "ar-AE")).toBe("Only English");
    expect(t({ en: "", ar: "عربية فقط" }, "en-AE")).toBe("عربية فقط");
  });

  it("returns an empty string when there is genuinely nothing to show", () => {
    expect(t({ en: "", ar: "" }, "en-AE")).toBe("");
  });
});

describe("helpers", () => {
  it("collapses a locale to its language", () => {
    expect(languageOf("ar-AE")).toBe("ar");
    expect(languageOf("en-AE")).toBe("en");
  });

  it("distinguishes a pair from a string", () => {
    expect(isLanguagePair("plain")).toBe(false);
    expect(isLanguagePair(pair("a", "ب"))).toBe(true);
  });

  it("picks one language out of a pair and leaves strings alone", () => {
    expect(pick(pair("Rings", "خواتم"), "ar")).toBe("خواتم");
    expect(pick("Rings", "ar")).toBe("Rings");
  });
});
