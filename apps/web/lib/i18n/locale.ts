import { cookies } from "next/headers";
import { UI_LOCALES, type UiLocale } from "./dictionaries";

export const LOCALE_COOKIE = "dukkanify_locale";

/**
 * The interface language for this request.
 *
 * A cookie rather than a path segment or a client-side store: it has to be
 * readable on the server so the very first HTML already carries the right
 * language and direction. Anything client-side means the page renders in
 * English and then flips, which is worse than not switching at all — and for
 * an RTL switch it means the whole layout visibly jumps.
 *
 * English is the default, stated once here.
 */
export async function getUiLocale(): Promise<UiLocale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isUiLocale(value) ? value : "en";
}

export function isUiLocale(value: unknown): value is UiLocale {
  return typeof value === "string" && (UI_LOCALES as readonly string[]).includes(value);
}
