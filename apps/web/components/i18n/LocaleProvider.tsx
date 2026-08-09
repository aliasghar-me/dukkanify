"use client";

import { createContext, useContext, useMemo } from "react";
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
  // Memoised so `t` keeps its identity between renders. A fresh `t` on every
  // render is not merely wasteful: a consumer that correctly lists it in a
  // `useCallback` dependency array gets a new callback each render, and a
  // `useEffect` depending on that callback then fetches in an endless loop.
  // The locale changes about once a session, so this is the natural lifetime.
  const value = useMemo(() => {
    const dict = DICTIONARIES[locale];
    return { locale, dict, t: (key: TranslationKey) => dict[key] };
  }, [locale]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useTranslation(): LocaleValue {
  return useContext(LocaleContext);
}
