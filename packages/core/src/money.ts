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

const LOCALE_BY_CURRENCY: Record<Currency, string> = {
  AED: "en-AE",
  SAR: "ar-SA",
  USD: "en-US",
  EUR: "en-IE",
};

export function formatMoney(minor: number, currency: Currency): string {
  return new Intl.NumberFormat(LOCALE_BY_CURRENCY[currency], {
    style: "currency",
    currency,
  }).format(toMajor(minor));
}
