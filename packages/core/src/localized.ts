import { z } from "zod";
import type { Locale } from "./cultural";

/**
 * Text that may exist in one language or in both.
 *
 * The contract began single-language: a store carried one `locale` and one set
 * of strings. Bilingual storefronts need every user-facing field to hold an
 * English and an Arabic version at once, which naively means changing 24 fields
 * and breaking all 43 files that import the contract in a single commit.
 *
 * So the type is widened rather than replaced. A plain string stays valid
 * forever, which keeps every existing store, fixture and test working, and a
 * `{ en, ar }` pair becomes possible alongside it. Fields can then migrate one
 * at a time behind a green suite instead of in one unreviewable change.
 *
 * The cost is deliberate and worth naming: consumers can no longer treat these
 * values as strings, and must resolve them through `t()`. That is the point —
 * the compiler now knows which call sites display text to a human, and there is
 * no way to render a language pair by accident.
 */

/** The short language tags a pair is keyed by. `en-AE` and `ar-AE` collapse to these. */
export const LANGUAGES = ["en", "ar"] as const;
export type Language = (typeof LANGUAGES)[number];

export interface LanguagePair {
  en: string;
  ar: string;
}

/** Either one string, or one per language. */
export type LocalizedText = string | LanguagePair;

/**
 * Wraps a string schema so it also accepts a language pair.
 *
 * The inner schema is applied to *each* language, so a 120-character limit on a
 * headline constrains the Arabic exactly as it constrains the English — a rule
 * that only held for one language would be no rule at all.
 */
export function localized<T extends z.ZodType<string>>(inner: T) {
  return z.union([inner, z.object({ en: inner, ar: inner })]);
}

/** The language half of a locale: `ar-AE` → `ar`. */
export function languageOf(locale: Locale): Language {
  return locale.startsWith("ar") ? "ar" : "en";
}

export function isLanguagePair(value: LocalizedText): value is LanguagePair {
  return typeof value !== "string";
}

/**
 * Resolves localized text for display.
 *
 * Falls back to the other language rather than rendering nothing: a store that
 * is half-translated should show the sentence it has, not a blank heading. The
 * fallback is silent by design — a visible marker like "[missing]" would ship a
 * developer's problem to a shopper.
 */
export function t(value: LocalizedText, locale: Locale | Language): string {
  if (typeof value === "string") return value;

  const wanted: Language = locale.startsWith("ar") ? "ar" : "en";
  const other: Language = wanted === "ar" ? "en" : "ar";
  return value[wanted] || value[other] || "";
}

/**
 * Reads one language out of a pair, keeping plain strings untouched.
 *
 * Used when a whole store is being narrowed to a single language — exporting,
 * or handing one language's copy to a renderer that has no locale of its own.
 */
export function pick(value: LocalizedText, language: Language): string {
  return t(value, language);
}

/** Builds a pair, for generators and fixtures that have both languages to hand. */
export function pair(en: string, ar: string): LanguagePair {
  return { en, ar };
}

/**
 * Replaces one language of a field, leaving the other untouched.
 *
 * This is what an editor needs and `pair()` cannot give it: the merchant is
 * typing in one language at a time, and a naive write would replace the whole
 * value and silently discard the translation they cannot currently see.
 *
 * A plain string widens into a pair rather than staying flat, with the previous
 * text kept as the other language. That is the honest reading of the edit: the
 * old string *was* the store's only copy, so it is still the best available text
 * for the language the merchant is not editing, and dropping it would turn one
 * edit into a half-empty store.
 */
export function withLanguage(
  value: LocalizedText,
  language: Language,
  next: string,
): LanguagePair {
  const current = typeof value === "string" ? { en: value, ar: value } : value;
  return { ...current, [language]: next };
}

/** The permissive shape, for reading text back out of a JSON column. */
export const LocalizedTextSchema = localized(z.string());

/**
 * Narrows untrusted JSON to `LocalizedText`.
 *
 * The columns holding this text are JSONB, so the database can only promise
 * "some JSON" — every read is a boundary where a cast would be a lie. Rows are
 * only ever written through the contract, so a failure here means an invariant
 * has already been broken upstream.
 *
 * It returns a fallback rather than throwing because the callers are list and
 * render paths: one malformed row should cost that row its name, not blank the
 * merchant's whole dashboard. Callers that genuinely cannot proceed on bad data
 * — the version snapshot mapper — validate the whole definition instead.
 */
export function toLocalizedText(value: unknown, fallback = ""): LocalizedText {
  const parsed = LocalizedTextSchema.safeParse(value);
  return parsed.success ? parsed.data : fallback;
}
