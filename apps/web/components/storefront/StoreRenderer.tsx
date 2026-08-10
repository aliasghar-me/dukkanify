"use client";

import type {
  LocalizedText,
  SectionDef,
  SectionType,
  StoreDefinition,
  ProductDef,
  PageDef,
} from "@dukkanify/core";
import { formatMoney, languageOf, t as resolveText } from "@dukkanify/core";
import Link from "next/link";
import { useState } from "react";
import { ProductImage } from "./ProductImage";
import { assignPhotos } from "./photoFor";
import { headingStyle, radiusStyle, themeStyle } from "./fonts";

/**
 * The renderer OWNS the UI. The AI only produced a validated StoreDefinition;
 * this component turns that data into components. Because every section type
 * maps to exactly one component through the registry below, the storefront is
 * a *total function* of the data — no arbitrary AI markup is ever executed, and
 * adding a new section type (the live-coding task) is a single registry entry.
 */

interface SectionProps<T extends SectionDef = SectionDef> {
  section: T;
  store: StoreDefinition;
  /**
   * Resolves a localized field to the one language this storefront speaks.
   *
   * Passed in rather than derived per section so the language is decided once,
   * at the top, from the store's own `locale` — a section that resolved for
   * itself could disagree with its siblings and render a half-translated page.
   * It is emphatically NOT the dashboard's interface language: an Arabic shop
   * embedded in an English dashboard stays Arabic for its shoppers.
   */
  text: (value: LocalizedText) => string;
  /** The category currently filtering the product grid, if any. Already resolved. */
  activeCategory?: string | null;
  /** Toggles that filter. Lifted to the renderer so the categories section and
   *  the products section — which are siblings — stay in step. */
  onSelectCategory?: (category: string | null) => void;
}

function HeroSection({ section, store, text }: SectionProps) {
  if (section.type !== "hero") return null;
  const { palette } = store.theme;
  return (
    <section
      className="px-4 py-16 text-center sm:px-6 sm:py-24"
      style={{ background: palette.background, color: palette.foreground }}
    >
      <h1
        className="mx-auto max-w-3xl text-3xl font-bold sm:text-4xl lg:text-5xl"
        style={headingStyle}
        data-edit="hero.headline"
      >
        {text(section.headline)}
      </h1>
      <p
        className="mx-auto mt-4 max-w-xl text-base opacity-80 sm:text-lg"
        data-edit="hero.subheadline"
      >
        {text(section.subheadline)}
      </p>
      <button
        className="mt-8 px-6 py-3 font-medium text-white"
        style={{ background: palette.primary, ...radiusStyle }}
      >
        {text(section.ctaLabel)}
      </button>
    </section>
  );
}

function CategoriesSection({
  section,
  store,
  text,
  activeCategory,
  onSelectCategory,
}: SectionProps) {
  if (section.type !== "categories") return null;
  const { accent } = store.theme.palette;

  return (
    <section
      className="border-y px-4 py-8 sm:px-6 sm:py-10"
      style={{ borderColor: accent }}
      aria-label={text(section.title)}
    >
      <h2 className="mb-6 text-center text-sm uppercase tracking-widest opacity-70">
        {text(section.title)}
      </h2>
      <div className="mx-auto flex max-w-4xl flex-wrap justify-center gap-3">
        {section.categories.map((category, i) => {
          // Resolved before it is compared or emitted. The filter travels as a
          // plain string so the products section can match it without knowing
          // anything about language pairs — both sides resolve through the same
          // `text`, so they agree by construction.
          const label = text(category);
          const isActive = activeCategory === label;
          return (
            <button
              // Keyed by index rather than by label: two categories can resolve
              // to the same string when one language of a pair is missing, and
              // duplicate keys silently drop a chip.
              key={i}
              type="button"
              // Clicking the active chip clears the filter, so there is always a
              // way back to the full catalogue without a reload.
              onClick={() => onSelectCategory?.(isActive ? null : label)}
              aria-pressed={isActive}
              className="rounded-full px-4 py-1.5 text-sm transition"
              style={
                isActive
                  ? { background: accent, color: "#fff" }
                  : { border: `1px solid ${accent}`, color: accent }
              }
            >
              {label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function ProductsSection({ section, store, text, activeCategory }: SectionProps) {
  if (section.type !== "products") return null;
  // Case-insensitive: the model writes category names twice — once on the
  // categories section, once on each product — and they can differ in casing.
  const visible = activeCategory
    ? store.products.filter(
        (p) => text(p.category).toLowerCase() === activeCategory.toLowerCase(),
      )
    : store.products;

  // Assigned across the whole catalogue, not per product, so two bottles of
  // water never share a photograph while the pool still has unused ones. Keyed
  // on the full product list rather than the filtered one, so a product keeps
  // its picture when a category filter is applied.
  // Matched on the category as displayed. `subjectFor` reads Arabic as well as
  // English, so resolving here keeps an Arabic storefront matching against its
  // own words rather than a language its shopper never sees — and a
  // single-language store behaves exactly as it did before.
  const photos = assignPhotos(
    store.products.map((p) => ({ category: text(p.category), imageSeed: p.imageSeed })),
  );

  return (
    <section
      className="px-4 py-12 sm:px-6 sm:py-16"
      style={{ background: store.theme.palette.background }}
    >
      <h2
        className="mb-8 text-center text-2xl font-semibold sm:mb-10"
        style={headingStyle}
      >
        {text(section.title)}
      </h2>
      {visible.length === 0 && (
        <p className="text-center text-sm opacity-70">
          No products in this category yet.
        </p>
      )}
      {/* Two-up on phones, as commerce grids conventionally are. The narrower
          gutter and gap are what make two columns readable at 320px rather than
          two slivers. */}
      <div className="mx-auto grid max-w-5xl grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {visible.map((p: ProductDef, i) => (
          <article
            key={i}
            className="overflow-hidden rounded-lg border bg-white/60 shadow-sm"
          >
            <ProductImage
              seed={p.imageSeed}
              label={text(p.name)}
              // The product's own photograph wins; the curated catalogue is the
              // fallback, and the gradient is the floor. A dead URL falls
              // through the same chain at runtime rather than leaving a hole.
              photo={p.imageUrl ?? photos[store.products.indexOf(p)] ?? null}
              fallbackPhoto={photos[store.products.indexOf(p)] ?? null}
              accent={store.theme.palette.accent}
            />
            <div className="p-3">
              <h3 className="truncate text-sm font-medium" style={headingStyle}>
                {text(p.name)}
              </h3>
              <p
                className="mt-1 text-sm font-semibold"
                style={{ color: store.theme.palette.primary }}
              >
                {formatMoney(p.priceMinor, store.currency)}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function RichTextSection({ section, store, text }: SectionProps) {
  if (section.type !== "richText") return null;
  return (
    <section
      className="px-4 py-12 sm:px-6 sm:py-16"
      style={{ background: store.theme.palette.background }}
    >
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="mb-4 text-2xl font-semibold" style={headingStyle}>
          {text(section.title)}
        </h2>
        <p className="opacity-80">{text(section.body)}</p>
      </div>
    </section>
  );
}

function ContactSection({ section, store, text }: SectionProps) {
  if (section.type !== "contact") return null;
  return (
    <section
      className="px-4 py-12 sm:px-6 sm:py-16"
      style={{ background: store.theme.palette.background }}
    >
      {/* `break-words`: an unbroken email or address is a single long token
          that would otherwise push the page wider than the viewport. */}
      <div className="mx-auto max-w-md break-words text-center">
        <h2 className="mb-4 text-2xl font-semibold" style={headingStyle}>
          {text(section.title)}
        </h2>
        <p className="opacity-80">{text(section.address)}</p>
        <p className="mt-2 opacity-80">{section.email}</p>
        <p className="opacity-80">{section.phone}</p>
      </div>
    </section>
  );
}

function TestimonialsSection({ section, store, text }: SectionProps) {
  if (section.type !== "testimonials") return null;
  return (
    <section
      className="px-4 py-12 sm:px-6 sm:py-16"
      style={{ background: store.theme.palette.background }}
    >
      <h2 className="mb-10 text-center text-2xl font-semibold" style={headingStyle}>
        {text(section.title)}
      </h2>
      <div className="mx-auto grid max-w-4xl gap-6 sm:grid-cols-2">
        {section.items.map((item, i) => (
          <blockquote key={i} className="rounded-lg border bg-white/60 p-5">
            <p className="italic opacity-90">“{text(item.quote)}”</p>
            <footer className="mt-3 text-sm font-medium">— {text(item.author)}</footer>
          </blockquote>
        ))}
      </div>
    </section>
  );
}

/**
 * Section registry. THIS is the extension point: to support a new section type,
 * add it to the Zod contract, whitelist it in the AI prompt, and add one row
 * here. No other rendering code changes.
 */
const SECTION_REGISTRY: Record<SectionType, (props: SectionProps) => JSX.Element | null> =
  {
    hero: HeroSection,
    categories: CategoriesSection,
    products: ProductsSection,
    richText: RichTextSection,
    contact: ContactSection,
    testimonials: TestimonialsSection,
  };

/**
 * One nav entry, rendered three ways depending on the surface:
 * a `<Link>` on the public storefront, a `<button>` in the builder preview
 * (which switches pages in memory), and plain text when neither is available.
 * `aria-current` marks the active page in all three.
 */
function StoreNavItem({
  page,
  isCurrent,
  href,
  onNavigate,
  text,
}: {
  page: PageDef;
  isCurrent: boolean;
  href?: string;
  onNavigate?: (pageSlug: string) => void;
  text: (value: LocalizedText) => string;
}) {
  const className = isCurrent ? "font-medium underline underline-offset-4" : "opacity-80";

  if (href) {
    return (
      <Link
        href={href}
        className={className}
        aria-current={isCurrent ? "page" : undefined}
      >
        {text(page.title)}
      </Link>
    );
  }
  if (onNavigate) {
    return (
      <button
        type="button"
        onClick={() => onNavigate(page.slug)}
        className={className}
        aria-current={isCurrent ? "page" : undefined}
      >
        {text(page.title)}
      </button>
    );
  }
  return <span className={className}>{text(page.title)}</span>;
}

export interface StoreRendererProps {
  store: StoreDefinition;
  /** Which page to show. Defaults to the home page. */
  pageSlug?: string;
  /**
   * Route prefix for the public storefront, e.g. `/store/noor`. When set, the
   * nav renders real links so About and Contact are reachable and crawlable.
   */
  linkBase?: string;
  /**
   * Builder preview: switch pages in memory instead of navigating, so an unsaved
   * store can be inspected page by page without a round trip.
   */
  onNavigate?: (pageSlug: string) => void;
}

export function StoreRenderer({
  store,
  pageSlug,
  linkBase,
  onNavigate,
}: StoreRendererProps) {
  // The home page's slug is model-generated ("home", "الرئيسية", …), so resolve
  // by slug when one is asked for and fall back to the page typed `home` —
  // never to `pages[0]`, whose order the model also chose.
  // One language for the whole storefront, taken from the store's own locale
  // and never from the dashboard's. A merchant reading their admin in English
  // is not a reason to show an Arabic shop's customers English.
  const text = (value: LocalizedText) => resolveText(value, languageOf(store.locale));

  const home = store.pages.find((p) => p.type === "home") ?? store.pages[0];
  const page = pageSlug ? (store.pages.find((p) => p.slug === pageSlug) ?? home) : home;
  // Filtering lives here, not in a section: the chips and the grid are siblings.
  //
  // The selection is stored *with* the page it was made on and read back only
  // when they still match, so switching pages in the builder — where this
  // component stays mounted — clears the filter without an effect. On the public
  // storefront each page is its own route, so it resets by remounting anyway.
  const [filter, setFilter] = useState<{ pageSlug: string; category: string | null }>({
    pageSlug: page?.slug ?? "",
    category: null,
  });
  const activeCategory = filter.pageSlug === page?.slug ? filter.category : null;
  const setActiveCategory = (category: string | null) =>
    setFilter({ pageSlug: page?.slug ?? "", category });

  if (!page) return null;

  return (
    // `dir` and `lang` are real attributes, not a data-* hook: the browser needs
    // `dir` to run the bidirectional algorithm (so mixed Arabic/Latin text and
    // punctuation order correctly), and `lang` to pick the right font stack and
    // tell a screen reader which language to speak. Setting them here rather
    // than on <html> means the builder can preview an RTL store inside an LTR
    // dashboard — the same renderer, two directions, on one page.
    //
    // The layout below survives the flip because it uses flexbox and logical
    // spacing rather than left/right offsets; nothing needs mirroring by hand.
    <div
      dir={store.direction}
      lang={store.locale}
      data-store-direction={store.direction}
      style={{
        background: store.theme.palette.background,
        color: store.theme.palette.foreground,
        ...themeStyle(store.theme),
      }}
    >
      {/* Wraps instead of overflowing: a long store name plus three page links
          does not fit on one 320px line, and logical spacing keeps the wrap
          correct in RTL without any mirrored classes. */}
      <header
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-4 sm:px-6"
        style={{ borderBottom: `1px solid ${store.theme.palette.accent}` }}
      >
        <span
          className="text-lg font-bold"
          style={{ color: store.theme.palette.primary }}
        >
          {text(store.name)}
        </span>
        <nav aria-label="Store pages" className="flex flex-wrap gap-4 text-sm">
          {store.pages.map((p) => (
            <StoreNavItem
              key={p.slug}
              page={p}
              isCurrent={p.slug === page.slug}
              // The home page is the storefront root, so it links to the base
              // rather than /store/<slug>/<home-slug> — one canonical URL per page.
              href={
                linkBase
                  ? p.type === "home"
                    ? linkBase
                    : `${linkBase}/${encodeURIComponent(p.slug)}`
                  : undefined
              }
              onNavigate={onNavigate}
              text={text}
            />
          ))}
        </nav>
      </header>

      {page.sections.map((section, i) => {
        const Component = SECTION_REGISTRY[section.type];
        return Component ? (
          <Component
            key={i}
            section={section}
            store={store}
            text={text}
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
          />
        ) : null;
      })}

      {/* The last English on an Arabic storefront was here. "Dukkanify" stays
          in Latin because it is a brand name; the words around it are copy and
          a shopper should not meet them in the wrong language. */}
      <footer className="px-6 py-8 text-center text-xs opacity-60">
        {store.direction === "rtl"
          ? `© ${text(store.name)} — صُنع بواسطة Dukkanify`
          : `© ${text(store.name)} — built with Dukkanify`}
      </footer>
    </div>
  );
}
