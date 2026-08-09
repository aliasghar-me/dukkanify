import { describe, it, expect } from "vitest";
import {
  CURRENCIES,
  LOCALES,
  currencyForLocale,
  defaultCulturalContext,
  directionForLocale,
} from "./cultural";

describe("directionForLocale", () => {
  it("reads direction from the language, not from one locale", () => {
    // The bug this replaces: direction was decided by `locale === "ar-AE"`, so
    // widening the market list left ar-SA and ur-PK rendering left-to-right.
    expect(directionForLocale("ar-AE")).toBe("rtl");
    expect(directionForLocale("ar-SA")).toBe("rtl");
    expect(directionForLocale("ur-PK")).toBe("rtl");
  });

  it("leaves Latin-script markets alone", () => {
    for (const locale of ["en-AE", "en-US", "en-PK", "fr-FR", "de-DE"] as const) {
      expect(directionForLocale(locale)).toBe("ltr");
    }
  });

  it("has an answer for every locale the contract allows", () => {
    for (const locale of LOCALES) {
      expect(["ltr", "rtl"]).toContain(directionForLocale(locale));
    }
  });
});

describe("currencyForLocale", () => {
  it("gives each pinned market its own money", () => {
    expect(currencyForLocale("en-AE")).toBe("AED");
    expect(currencyForLocale("ar-SA")).toBe("SAR");
    expect(currencyForLocale("en-GB")).toBe("GBP");
    expect(currencyForLocale("en-US")).toBe("USD");
    expect(currencyForLocale("ur-PK")).toBe("PKR");
    expect(currencyForLocale("de-DE")).toBe("EUR");
  });

  it("covers every locale the contract allows", () => {
    // A locale with no currency would silently fall back to dirhams, which is
    // the class of bug this whole change exists to remove.
    for (const locale of LOCALES) {
      expect(CURRENCIES).toContain(currencyForLocale(locale));
    }
  });
});

describe("defaultCulturalContext", () => {
  it("defaults to the UAE market when nothing is supplied", () => {
    expect(defaultCulturalContext()).toEqual({
      locale: "en-AE",
      direction: "ltr",
      currency: "AED",
      market: "UAE",
    });
  });

  it("derives direction from a supplied locale rather than defaulting it", () => {
    expect(defaultCulturalContext({ locale: "ar-AE" }).direction).toBe("rtl");
  });
});
