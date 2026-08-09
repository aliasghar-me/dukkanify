"use client";

import { STORE_CATEGORIES, type StoreCategoryId } from "@dukkanify/core";
import { useTranslation } from "@/components/i18n/LocaleProvider";

/**
 * "What kind of business are you building?" — the first real interaction in the
 * product, so it takes the whole canvas rather than a corner of the sidebar.
 *
 * Deliberately not ten floating rounded cards. Ten equal boxes with a shadow
 * each is the shape every generated interface reaches for, and it reads as a
 * settings screen. This is one hairline grid whose cells share their borders,
 * numbered like an index — a considered list of what the platform builds, which
 * is what it actually is. The numerals also give the eye somewhere to travel
 * that is not ten identical headings.
 *
 * Presentation only: the choice is owned by `BuilderClient`.
 */
export function CategoryChooser({
  onSelect,
}: {
  onSelect: (id: StoreCategoryId) => void;
}) {
  const { t, locale } = useTranslation();

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
      <header className="max-w-xl">
        <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-pistachio/70">
          {t("builder.chooseCategoryEyebrow")}
        </p>
        <h1 className="mt-3 font-display text-3xl leading-[1.1] text-sand sm:text-4xl">
          {t("builder.chooseCategoryTitle")}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-sand/60">
          {t("builder.chooseCategoryHint")}
        </p>
      </header>

      {/* One shared hairline: each cell draws only its top and inline-start
          edge, and the container closes the remaining two. Ten separate
          bordered cards would double every interior line. */}
      <ul className="mt-10 grid grid-cols-1 gap-px border-s border-t border-pistachio/15 bg-pistachio/15 sm:grid-cols-2 lg:grid-cols-3">
        {STORE_CATEGORIES.map((category, index) => (
          <li key={category.id} className="contents">
            <button
              type="button"
              onClick={() => onSelect(category.id)}
              // Ten does not divide by three, so the last cell would sit beside
              // two empty ones and the container's hairline tint would show
              // through as a pale rectangle that reads as a rendering fault.
              // It spans the row instead — and services, the one trade here
              // that sells appointments rather than goods, is a reasonable
              // thing to give a closing band of its own.
              className={`group flex h-full flex-col items-start gap-2 border-b border-e border-pistachio/15 bg-oud p-5 text-start transition-colors hover:bg-sand/[0.07] focus-visible:relative focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:p-6 ${
                index === STORE_CATEGORIES.length - 1 ? "lg:col-span-3" : ""
              }`}
            >
              <div className="flex w-full items-baseline justify-between gap-3">
                <span
                  aria-hidden
                  className="text-lg leading-none text-gold transition-transform duration-200 group-hover:-translate-y-0.5"
                >
                  {/* U+FE0E forces text presentation. Several of these glyphs
                      have an emoji form on macOS, and the mix rendered some
                      marks flat and others as colour emoji — the set has to
                      look like one family. */}
                  {`${category.icon}︎`}
                </span>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.2em] text-sand/25">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <h2 className="mt-1 font-display text-base text-sand">
                {locale === "ar" ? category.nameAr : category.name}
              </h2>
              <p className="text-[13px] leading-relaxed text-sand/55">
                {locale === "ar" ? category.descriptionAr : category.description}
              </p>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
