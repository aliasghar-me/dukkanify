import type { Currency } from "./cultural";

/**
 * Money is stored and passed around in MINOR units (integers) to avoid
 * floating-point rounding bugs. 79.00 AED is represented as 7900.
 */

export function toMinor(major: number): number {
  return Math.round(major * 100);
}

export function toMajor(minor: number): number {
  return minor / 100;
}

/**
 * The locale each currency is formatted in — symbol placement and digit
 * grouping are conventions of the market, not of the code.
 *
 * `Record<Currency, string>` is exhaustive on purpose: adding a currency to the
 * contract fails this file to compile until someone decides how it should be
 * written. That is how widening the currency list was caught here rather than
 * as a wrong-looking price on a storefront.
 */
const LOCALE_BY_CURRENCY: Record<Currency, string> = {
  AED: "en-AE",
  SAR: "ar-SA",
  QAR: "en-QA",
  KWD: "en-KW",
  BHD: "en-BH",
  OMR: "en-OM",
  EGP: "en-EG",
  USD: "en-US",
  EUR: "en-IE",
  GBP: "en-GB",
  PKR: "en-PK",
  INR: "en-IN",
};

export function formatMoney(minor: number, currency: Currency): string {
  return new Intl.NumberFormat(LOCALE_BY_CURRENCY[currency], {
    style: "currency",
    currency,
  }).format(toMajor(minor));
}
