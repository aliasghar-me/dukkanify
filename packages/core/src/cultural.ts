/**
 * Dukkanify Cultural Design System
 * --------------------------------
 * Dukkanify is positioned around an authentic Arab/Emirati commercial identity.
 * Rather than sprinkling stereotypes through prompts, we encode a small,
 * configurable cultural context that both the AI prompt and the renderer read
 * from. This keeps "culture" as data, not hard-coded strings.
 */

export const LOCALES = ["en-AE", "ar-AE"] as const;
export type Locale = (typeof LOCALES)[number];

export const DIRECTIONS = ["ltr", "rtl"] as const;
export type Direction = (typeof DIRECTIONS)[number];

export const CURRENCIES = ["AED", "SAR", "USD", "EUR"] as const;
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

export function directionForLocale(locale: Locale): Direction {
  return locale === "ar-AE" ? "rtl" : "ltr";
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
