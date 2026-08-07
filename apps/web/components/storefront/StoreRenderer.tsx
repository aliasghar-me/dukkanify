"use client";

import type {
  SectionDef,
  SectionType,
  StoreDefinition,
  ProductDef,
} from "@dukkanify/core";
import { formatMoney } from "@dukkanify/core";
import { ProductImage } from "./ProductImage";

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
}

function HeroSection({ section, store }: SectionProps) {
  if (section.type !== "hero") return null;
  const { palette } = store.theme;
  return (
    <section
      className="px-6 py-24 text-center"
      style={{ background: palette.background, color: palette.foreground }}
    >
      <h1
        className="mx-auto max-w-3xl text-4xl font-bold sm:text-5xl"
        data-edit="hero.headline"
      >
        {section.headline}
      </h1>
      <p
        className="mx-auto mt-4 max-w-xl text-lg opacity-80"
        data-edit="hero.subheadline"
      >
        {section.subheadline}
      </p>
      <button
        className="mt-8 rounded-md px-6 py-3 font-medium text-white"
        style={{ background: palette.primary }}
      >
        {section.ctaLabel}
      </button>
    </section>
  );
}

function CategoriesSection({ section, store }: SectionProps) {
  if (section.type !== "categories") return null;
  return (
    <section
      className="border-y px-6 py-10"
      style={{ borderColor: store.theme.palette.accent }}
    >
      <h2 className="mb-6 text-center text-sm uppercase tracking-widest opacity-70">
        {section.title}
      </h2>
      <div className="mx-auto flex max-w-4xl flex-wrap justify-center gap-3">
        {section.categories.map((c) => (
          <span
            key={c}
            className="rounded-full px-4 py-1.5 text-sm"
            style={{ background: store.theme.palette.accent, color: "#fff" }}
          >
            {c}
          </span>
        ))}
      </div>
    </section>
  );
}

function ProductsSection({ section, store }: SectionProps) {
  if (section.type !== "products") return null;
  return (
    <section
      className="px-6 py-16"
      style={{ background: store.theme.palette.background }}
    >
      <h2 className="mb-10 text-center text-2xl font-semibold">{section.title}</h2>
      <div className="mx-auto grid max-w-5xl grid-cols-2 gap-6 sm:grid-cols-4">
        {store.products.map((p: ProductDef, i) => (
          <article
            key={i}
            className="overflow-hidden rounded-lg border bg-white/60 shadow-sm"
          >
            <ProductImage
              seed={p.imageSeed}
              label={p.name}
              accent={store.theme.palette.accent}
            />
            <div className="p-3">
              <h3 className="truncate text-sm font-medium">{p.name}</h3>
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

function RichTextSection({ section, store }: SectionProps) {
  if (section.type !== "richText") return null;
  return (
    <section
      className="px-6 py-16"
      style={{ background: store.theme.palette.background }}
    >
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="mb-4 text-2xl font-semibold">{section.title}</h2>
        <p className="opacity-80">{section.body}</p>
      </div>
    </section>
  );
}

function ContactSection({ section, store }: SectionProps) {
  if (section.type !== "contact") return null;
  return (
    <section
      className="px-6 py-16"
      style={{ background: store.theme.palette.background }}
    >
      <div className="mx-auto max-w-md text-center">
        <h2 className="mb-4 text-2xl font-semibold">{section.title}</h2>
        <p className="opacity-80">{section.address}</p>
        <p className="mt-2 opacity-80">{section.email}</p>
        <p className="opacity-80">{section.phone}</p>
      </div>
    </section>
  );
}

function TestimonialsSection({ section, store }: SectionProps) {
  if (section.type !== "testimonials") return null;
  return (
    <section
      className="px-6 py-16"
      style={{ background: store.theme.palette.background }}
    >
      <h2 className="mb-10 text-center text-2xl font-semibold">{section.title}</h2>
      <div className="mx-auto grid max-w-4xl gap-6 sm:grid-cols-2">
        {section.items.map((t, i) => (
          <blockquote key={i} className="rounded-lg border bg-white/60 p-5">
            <p className="italic opacity-90">“{t.quote}”</p>
            <footer className="mt-3 text-sm font-medium">— {t.author}</footer>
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

export function StoreRenderer({
  store,
  pageSlug = "home",
}: {
  store: StoreDefinition;
  pageSlug?: string;
}) {
  const page = store.pages.find((p) => p.slug === pageSlug) ?? store.pages[0];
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
      }}
    >
      <header
        className="flex items-center justify-between px-6 py-4"
        style={{ borderBottom: `1px solid ${store.theme.palette.accent}` }}
      >
        <span
          className="text-lg font-bold"
          style={{ color: store.theme.palette.primary }}
        >
          {store.name}
        </span>
        <nav aria-label="Store pages" className="flex gap-4 text-sm opacity-80">
          {store.pages.map((p) => (
            <span key={p.slug}>{p.title}</span>
          ))}
        </nav>
      </header>

      {page.sections.map((section, i) => {
        const Component = SECTION_REGISTRY[section.type];
        return Component ? <Component key={i} section={section} store={store} /> : null;
      })}

      <footer className="px-6 py-8 text-center text-xs opacity-60">
        © {store.name} — built with Dukkanify
      </footer>
    </div>
  );
}
