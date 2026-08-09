"use client";

import { createContext, useContext } from "react";
import {
  DICTIONARIES,
  type Dictionary,
  type TranslationKey,
  type UiLocale,
} from "@/lib/i18n/dictionaries";

interface LocaleValue {
  locale: UiLocale;
  dict: Dictionary;
  t: (key: TranslationKey) => string;
}

const LocaleContext = createContext<LocaleValue>({
  locale: "en",
  dict: DICTIONARIES.en,
  t: (key) => DICTIONARIES.en[key],
});

/**
 * Carries the request's language to client components.
 *
 * The locale is resolved on the server from a cookie and handed down, rather
 * than read again here — two sources would eventually disagree, and the one
 * that renders the first HTML is the one that matters.
 */
export function LocaleProvider({
  locale,
  children,
}: {
  locale: UiLocale;
  children: React.ReactNode;
}) {
  const dict = DICTIONARIES[locale];
  return (
    <LocaleContext.Provider value={{ locale, dict, t: (key) => dict[key] }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useTranslation(): LocaleValue {
  return useContext(LocaleContext);
}
