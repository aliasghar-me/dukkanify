"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { setUiLocale } from "@/lib/i18n/actions";
import { UI_LOCALES, type UiLocale } from "@/lib/i18n/dictionaries";
import { useTranslation } from "./LocaleProvider";

const LABELS: Record<UiLocale, { name: string; flag: string }> = {
  // Each language names itself. "Arabic" written in English is for people who
  // already read English — the people who need the control are the others.
  en: { name: "English", flag: "🇬🇧" },
  ar: { name: "العربية", flag: "🇦🇪" },
};

/**
 * The language chooser: a button naming the current language, and a dropdown
 * listing all of them.
 *
 * It was a radio group showing both languages side by side, on the reasoning
 * that a menu costing a click to reveal two items is a menu for the sake of
 * one. The dropdown is the deliberate replacement: it reads as a selector
 * rather than as two competing buttons, it holds its width as languages are
 * added, and it stops the inactive language from sitting permanently in the
 * chrome of every page.
 *
 * The tradeoff it accepts is that the language you are *not* reading is now
 * one interaction away. That is why the trigger always spells out the current
 * language rather than showing a bare globe: the control still has to name a
 * language to be findable by someone who cannot read the page it sits on.
 *
 * There was a `compact` prop that abbreviated the inactive language to "EN" /
 * "ع" where the chrome was tight. It is gone with the side-by-side layout that
 * needed it — one name and a caret fit everywhere the pair used to.
 */
export function LanguageSwitcher() {
  const { locale, t } = useTranslation();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const options = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!open) return;

    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      // Focus goes back where it came from, or the menu closes into nowhere and
      // a keyboard user restarts from the top of the document.
      trigger.current?.focus();
    }
    function onPointer(event: MouseEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  // Opening moves focus onto the current language rather than the first one, so
  // the arrow keys start from where you are instead of from the top of a list
  // whose selected item may be below the fold.
  useEffect(() => {
    if (!open) return;
    options.current[UI_LOCALES.indexOf(locale)]?.focus();
  }, [open, locale]);

  function choose(option: UiLocale) {
    setOpen(false);
    trigger.current?.focus();
    // Re-selecting the current language would still round-trip to the server
    // and re-render the tree for no change.
    if (option !== locale) startTransition(() => void setUiLocale(option));
  }

  function moveFocus(from: number, delta: number) {
    const next = (from + delta + UI_LOCALES.length) % UI_LOCALES.length;
    options.current[next]?.focus();
  }

  const current = LABELS[locale];

  return (
    <div ref={container} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          // Opening with the arrows is what makes this a selector to a keyboard
          // user rather than a button that happens to reveal a list.
          event.preventDefault();
          setOpen(true);
        }}
        disabled={pending}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t("nav.language")}
        className="flex items-center gap-1.5 rounded-md border border-current/20 px-2 py-1 text-xs transition-colors hover:border-current/40 hover:bg-current/[0.06] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        <span aria-hidden>{current.flag}</span>
        {/* Always a word, never a flag alone: a flag names a country, not a
            language — Arabic is not the UAE — and it says nothing to a screen
            reader. Tight placements shorten the word rather than remove it,
            and the full name stays available as the accessible name. */}
        <span className="sr-only">{current.name}</span>
        <span aria-hidden>{current.name}</span>
        <span aria-hidden className="text-[10px] opacity-60">
          ▾
        </span>
      </button>

      {open && (
        // `end-0` rather than `right-0`: under RTL the menu has to hang off the
        // other edge, and a physical offset would push it off screen.
        <ul
          role="listbox"
          aria-label={t("nav.language")}
          aria-activedescendant={`lang-option-${locale}`}
          className="absolute end-0 z-40 mt-2 min-w-full overflow-hidden rounded-md border border-pistachio/20 bg-oud py-1 shadow-xl shadow-black/40"
        >
          {UI_LOCALES.map((option, index) => {
            const selected = option === locale;
            return (
              <li key={option} role="none">
                <button
                  id={`lang-option-${option}`}
                  ref={(el) => {
                    options.current[index] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => choose(option)}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown") {
                      event.preventDefault();
                      moveFocus(index, 1);
                    } else if (event.key === "ArrowUp") {
                      event.preventDefault();
                      moveFocus(index, -1);
                    } else if (event.key === "Tab") {
                      // Tabbing out of an open menu should close it, not leave
                      // it hanging over the page you have moved on to.
                      setOpen(false);
                    }
                  }}
                  className={`flex w-full items-center gap-2 whitespace-nowrap px-3 py-1.5 text-start text-xs transition-colors hover:bg-sand/10 focus-visible:outline-none focus-visible:bg-sand/10 ${
                    selected ? "font-medium text-sand" : "text-sand/70"
                  }`}
                >
                  <span aria-hidden>{LABELS[option].flag}</span>
                  <span>{LABELS[option].name}</span>
                  {/* Selection is marked with a glyph as well as weight and
                      colour, because colour alone is not available to
                      everyone. */}
                  <span aria-hidden className="ms-auto ps-2 text-gold">
                    {selected ? "✓" : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
