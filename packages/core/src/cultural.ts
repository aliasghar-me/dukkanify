/**
 * Dukkanify Cultural Design System
 * --------------------------------
 * Dukkanify is positioned around an authentic Arab/Emirati commercial identity.
 * Rather than sprinkling stereotypes through prompts, we encode a small,
 * configurable cultural context that both the AI prompt and the renderer read
 * from. This keeps "culture" as data, not hard-coded strings.
 */

/**
 * Markets Dukkanify can generate for.
 *
 * This list was UAE-only, which meant the validator rejected a *correct* answer
 * whenever a merchant described a shop in Karachi, London or New York — the
 * model was never the limitation. Arabic stays first-class: `ar-AE` still
 * drives RTL and the Arabic-capable font rule.
 */
export const LOCALES = [
  "en-AE",
  "ar-AE",
  "ar-SA",
  "en-SA",
  "en-GB",
  "en-US",
  "en-PK",
  "ur-PK",
  "en-IN",
  "fr-FR",
  "de-DE",
] as const;
export type Locale = (typeof LOCALES)[number];

export const DIRECTIONS = ["ltr", "rtl"] as const;
export type Direction = (typeof DIRECTIONS)[number];

export const CURRENCIES = [
  "AED",
  "SAR",
  "QAR",
  "KWD",
  "BHD",
  "OMR",
  "EGP",
  "USD",
  "EUR",
  "GBP",
  "PKR",
  "INR",
] as const;
export type Currency = (typeof CURRENCIES)[number];

/**
 * Curated category vocabulary the AI is allowed to draw from. Constraining the
 * category space keeps generated stores coherent and on-brand for the region.
 */
export const CULTURAL_CATEGORIES = [
  "Oud",
  "Perfume",
  "Bukhoor",
  "Gifts",
  "Abaya",
  "Dates",
  "Arabic Coffee",
  "Home Fragrance",
  "Accessories",
] as const;

export interface CulturalContext {
  locale: Locale;
  direction: Direction;
  currency: Currency;
  market: string; // e.g. "UAE"
}

/**
 * The currency a market ordinarily trades in.
 *
 * Only used when a merchant pins a locale but says nothing about money — the
 * point of pinning en-PK is a store priced in rupees, not one that inherits
 * whatever default happened to be lying around. When nothing is pinned at all,
 * the model chooses both from the request instead; this map is not consulted.
 */
const CURRENCY_BY_REGION: Record<string, Currency> = {
  AE: "AED",
  SA: "SAR",
  GB: "GBP",
  US: "USD",
  PK: "PKR",
  IN: "INR",
  FR: "EUR",
  DE: "EUR",
};

export function currencyForLocale(locale: Locale): Currency {
  const region = locale.split("-")[1];
  // `region &&` would let an empty string through as the result under
  // noUncheckedIndexedAccess; the lookup has to be the only thing that answers.
  return (region === undefined ? undefined : CURRENCY_BY_REGION[region]) ?? "AED";
}

export function directionForLocale(locale: Locale): Direction {
  // Direction follows the *language*, not one specific locale. Hard-coding
  // "ar-AE" left ar-SA and ur-PK rendering left-to-right the moment the locale
  // list grew — the exact bug that widening an enum tends to hide.
  const language = locale.split("-")[0];
  return language === "ar" || language === "ur" ? "rtl" : "ltr";
}

export function defaultCulturalContext(
  partial: Partial<CulturalContext> = {},
): CulturalContext {
  const locale = partial.locale ?? "en-AE";
  return {
    locale,
    direction: partial.direction ?? directionForLocale(locale),
    currency: partial.currency ?? "AED",
    market: partial.market ?? "UAE",
  };
}
