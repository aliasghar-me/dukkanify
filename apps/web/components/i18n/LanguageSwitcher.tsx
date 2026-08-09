"use client";

import { useTransition } from "react";
import { setUiLocale } from "@/lib/i18n/actions";
import { UI_LOCALES, type UiLocale } from "@/lib/i18n/dictionaries";
import { useTranslation } from "./LocaleProvider";

const LABELS: Record<UiLocale, { name: string; short: string; flag: string }> = {
  // Each language names itself. "Arabic" written in English is for people who
  // already read English — the people who need the control are the others.
  en: { name: "English", short: "EN", flag: "🇬🇧" },
  ar: { name: "العربية", short: "ع", flag: "🇦🇪" },
};

/**
 * The one place in the interface where both languages appear at once.
 *
 * That is the point of the exception: this control's job is to name the
 * choice, so it must show the language you are not currently reading. Every
 * other surface renders in exactly one language.
 *
 * A radio group rather than a dropdown — there are two options, and a menu
 * that costs a click to reveal two items is a menu for the sake of one.
 */
export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, t } = useTranslation();
  const [pending, startTransition] = useTransition();

  return (
    <div
      role="radiogroup"
      aria-label={t("nav.language")}
      className="inline-flex items-center rounded-md border border-current/20 p-0.5"
    >
      {UI_LOCALES.map((option) => {
        const active = option === locale;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={pending}
            onClick={() => startTransition(() => void setUiLocale(option))}
            className={`flex items-center gap-1.5 rounded px-2 py-1 text-xs transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
              active
                ? "bg-current/10 font-medium"
                : "opacity-60 hover:bg-current/[0.06] hover:opacity-100"
            }`}
          >
            <span aria-hidden>{LABELS[option].flag}</span>
            {/* Always a word, never a flag alone: a flag names a country, not
                a language — Arabic is not the UAE — and it says nothing to a
                screen reader. Tight placements shorten the word rather than
                remove it, and the full name stays available as the label. */}
            <span className="sr-only">{LABELS[option].name}</span>
            <span aria-hidden>
              {compact && !active ? LABELS[option].short : LABELS[option].name}
            </span>
          </button>
        );
      })}
    </div>
  );
}
