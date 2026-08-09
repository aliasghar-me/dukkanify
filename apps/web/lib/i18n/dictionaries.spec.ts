import { describe, it, expect } from "vitest";
import { DICTIONARIES, UI_LOCALES, ar, directionOf, en } from "./dictionaries";

/**
 * Key parity is already a compile error — `ar` is typed as
 * `Record<TranslationKey, string>`, so omitting a key fails to build. These
 * tests cover what the type system cannot: that a translation is not silently
 * the English string, and that nothing is blank.
 */
describe("UI dictionaries", () => {
  it("has exactly the same keys in both languages", () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  });

  it("has no empty translation", () => {
    for (const [locale, dict] of Object.entries(DICTIONARIES)) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim(), `${locale}.${key} is blank`).not.toBe("");
      }
    }
  });

  it("actually translates — Arabic is not a copy of English", () => {
    // A dictionary that typechecks while holding English strings is the
    // failure mode this catches: parity satisfied, nothing localised.
    const arabicScript = /[؀-ۿ]/;
    const untranslated = (Object.keys(en) as Array<keyof typeof en>).filter(
      (key) => ar[key] === en[key],
    );

    // The language names are the deliberate exception: "English" is written in
    // English inside the Arabic UI, because a language picker names languages
    // in their own tongue.
    expect(untranslated).toEqual(["nav.languageEnglish", "nav.languageArabic"]);

    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      if (key === "nav.languageEnglish" || key === "nav.languageArabic") continue;
      expect(arabicScript.test(ar[key]), `${key} has no Arabic script`).toBe(true);
    }
  });

  it("covers every locale the switcher offers", () => {
    for (const locale of UI_LOCALES) {
      expect(DICTIONARIES[locale]).toBeDefined();
    }
  });

  it("reads direction from the language", () => {
    expect(directionOf("ar")).toBe("rtl");
    expect(directionOf("en")).toBe("ltr");
  });
});
