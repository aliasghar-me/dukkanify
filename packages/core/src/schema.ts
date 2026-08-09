import { z } from "zod";
import { CURRENCIES, LOCALES, DIRECTIONS, directionForLocale } from "./cultural";
import { STORE_CATEGORY_IDS } from "./store-categories";

/**
 * THE CONTRACT.
 * -------------
 * This is the boundary between the untrusted LLM and our trusted system.
 * The model may only ever produce a `StoreDefinition`. It never emits code,
 * HTML or component markup — only data that satisfies these rules. Both the
 * NestJS backend and the Next.js renderer import this exact schema, so there is
 * one source of truth and no drift.
 *
 * Every constraint here is a constraint the AI physically cannot violate
 * without failing validation (and triggering a single repair attempt).
 */

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const hexColor = z.string().regex(HEX, "must be a hex color, e.g. #C8A24B");

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be a url-safe slug");

/**
 * The enumerable halves of the design system, exported so the editor UI can be
 * generated from the contract instead of repeating these literals. Adding a font
 * here is the only edit needed for it to appear in the editor's picker — and the
 * renderer's font map is keyed by the same union, so it won't compile until the
 * family is actually wired up.
 */
export const HEADING_FONTS = [
  "Cairo",
  "Tajawal",
  "Playfair Display",
  "Inter",
  "Poppins",
] as const;
export const BODY_FONTS = ["Cairo", "Tajawal", "Inter", "Poppins", "Lato"] as const;
export const RADII = ["none", "sm", "md", "lg", "full"] as const;

/**
 * The families that actually ship Arabic glyphs. Picking Playfair Display for an
 * `ar-AE` store is not a style choice — the browser has no glyphs to draw and
 * silently falls back to a system font, so the storefront renders in something
 * nobody chose. Generation coerces to one of these for RTL locales.
 */
export const ARABIC_CAPABLE_FONTS = ["Cairo", "Tajawal"] as const;
export type ArabicCapableFont = (typeof ARABIC_CAPABLE_FONTS)[number];

export function supportsArabic(font: string): font is ArabicCapableFont {
  return (ARABIC_CAPABLE_FONTS as readonly string[]).includes(font);
}
/** The palette roles a theme defines, in the order an editor should show them. */
export const PALETTE_ROLES = [
  "primary",
  "secondary",
  "accent",
  "background",
  "foreground",
] as const;
export type PaletteRole = (typeof PALETTE_ROLES)[number];

/** Design tokens. Deliberately small and enumerable so the renderer is total. */
export const ThemeSchema = z.object({
  palette: z.object({
    primary: hexColor,
    secondary: hexColor,
    background: hexColor,
    foreground: hexColor,
    accent: hexColor,
  }),
  typography: z.object({
    headingFont: z.enum(HEADING_FONTS),
    bodyFont: z.enum(BODY_FONTS),
  }),
  radius: z.enum(RADII).default("md"),
});
export type Theme = z.infer<typeof ThemeSchema>;

export const ProductSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().min(1).max(400),
  // minor units (fils). Positive integer, capped to a sane range.
  priceMinor: z.number().int().positive().max(100_000_00),
  category: z.string().min(1).max(40),
  /**
   * Deterministic key for choosing a fallback photograph or gradient. Always
   * present, because something must render when there is no URL.
   */
  imageSeed: z.string().min(1).max(60),
  /**
   * An actual photograph, when one is known.
   *
   * Optional and http(s)-only: it may come from the model, from a curated
   * catalogue, or from a merchant pasting a link, and it may be absent or
   * dead. The renderer degrades through URL -> catalogue photo -> gradient, so
   * no value here can break a storefront. Constrained to a URL because this
   * string reaches an `src` attribute — a `javascript:` or `data:` payload
   * must never get that far.
   */
  imageUrl: z
    .string()
    .url()
    .max(500)
    .refine((u) => u.startsWith("http://") || u.startsWith("https://"), {
      message: "must be an http(s) URL",
    })
    .optional(),
});
export type ProductDef = z.infer<typeof ProductSchema>;

/* ── Section discriminated union ─────────────────────────────────────────── */

const HeroSection = z.object({
  type: z.literal("hero"),
  headline: z.string().min(1).max(120),
  subheadline: z.string().min(1).max(240),
  ctaLabel: z.string().min(1).max(40),
});

const CategoriesSection = z.object({
  type: z.literal("categories"),
  title: z.string().min(1).max(80),
  // Three is the floor. Two was enough to prove the section worked, but a
  // storefront that offers a shopper two shelves has not really been
  // merchandised, and the brief asks for three with four to eight typical.
  categories: z.array(z.string().min(1).max(40)).min(3).max(24),
});

const ProductsSection = z.object({
  type: z.literal("products"),
  title: z.string().min(1).max(80),
});

const RichTextSection = z.object({
  type: z.literal("richText"),
  title: z.string().min(1).max(80),
  body: z.string().min(1).max(2000),
});

const ContactSection = z.object({
  type: z.literal("contact"),
  title: z.string().min(1).max(80),
  email: z.string().email(),
  phone: z.string().min(3).max(30),
  address: z.string().min(1).max(200),
});

const TestimonialsSection = z.object({
  type: z.literal("testimonials"),
  title: z.string().min(1).max(80),
  items: z
    .array(
      z.object({
        author: z.string().min(1).max(60),
        quote: z.string().min(1).max(300),
      }),
    )
    .min(1)
    .max(6),
});

export const SectionSchema = z.discriminatedUnion("type", [
  HeroSection,
  CategoriesSection,
  ProductsSection,
  RichTextSection,
  ContactSection,
  TestimonialsSection,
]);
export type SectionDef = z.infer<typeof SectionSchema>;
export type SectionType = SectionDef["type"];

export const PageSchema = z.object({
  type: z.enum(["home", "about", "contact"]),
  title: z.string().min(1).max(80),
  slug: slug,
  sections: z.array(SectionSchema).min(1).max(8),
});
export type PageDef = z.infer<typeof PageSchema>;

/* ── Store definition (the whole generated artifact) ─────────────────────── */

export const StoreDefinitionSchema = z
  .object({
    name: z.string().min(1).max(60),
    slug: slug,
    description: z.string().min(1).max(280),
    locale: z.enum(LOCALES),
    direction: z.enum(DIRECTIONS),
    currency: z.enum(CURRENCIES),
    theme: ThemeSchema,
    // Exactly 8 mock products, per the assessment spec.
    // A real catalogue is not eight items. The floor stays at 8 so every store
    // generated before this change is still valid; the ceiling is what lets a
    // merchant's request for a full catalogue actually be honoured.
    products: z.array(ProductSchema).min(8).max(30),
    // home + about + contact.
    pages: z.array(PageSchema).min(3).max(3),
  })
  .superRefine((store, ctx) => {
    // Business rule: RTL locales must declare rtl direction and vice-versa.
    // Derived from the language rather than compared against "ar-AE": that
    // comparison required an ar-SA store to be left-to-right, so a Saudi store
    // that generation had correctly set to rtl was rejected on the way back in.
    const expected = directionForLocale(store.locale);
    if (store.direction !== expected) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["direction"],
        message: `direction must be "${expected}" for locale "${store.locale}"`,
      });
    }
    // Business rule: exactly one page of each required type.
    const types = store.pages.map((p) => p.type).sort();
    if (types.join(",") !== "about,contact,home") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pages"],
        message: "pages must contain exactly one home, one about and one contact page",
      });
    }
    // Business rule: the home page must contain a hero + a products section.
    const home = store.pages.find((p) => p.type === "home");
    if (home) {
      const kinds = new Set(home.sections.map((s) => s.type));
      if (!kinds.has("hero")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["pages"],
          message: "home page must include a hero section",
        });
      }
      if (!kinds.has("products")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["pages"],
          message: "home page must include a products section",
        });
      }
    }
    // Business rule: a categories section may not advertise a category that
    // nothing is filed under. The prompt asks for this and a real generation
    // broke it anyway — a jewellery store listed "Gifts" with no gift in the
    // catalogue, which is a nav link to an empty shelf. Stating it here means
    // the repair pass fixes it instead of the shopper finding it.
    const sold = new Set(store.products.map((p) => p.category));
    for (const page of store.pages) {
      for (const section of page.sections) {
        if (section.type !== "categories") continue;
        const dead = section.categories.filter((c) => !sold.has(c));
        if (dead.length > 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["pages"],
            message:
              `categories section lists ${dead.map((d) => `"${d}"`).join(", ")}, ` +
              "which no product belongs to — every listed category must be sold",
          });
        }
      }
    }
  });

export type StoreDefinition = z.infer<typeof StoreDefinitionSchema>;

/**
 * Lifecycle status. Not part of the AI-generated definition — the model has no
 * business deciding whether a store is live — but it is store domain data, so it
 * belongs in the contract package where both the API and the web app can use it.
 */
export const STORE_STATUSES = ["draft", "published"] as const;
export type StoreStatus = (typeof STORE_STATUSES)[number];

/** Input a merchant provides to the generator. */
export const GenerationInputSchema = z.object({
  // Trimmed *before* the length check, so "        " is rejected as empty
  // rather than passing an 8-character minimum on whitespace alone. The upper
  // bound is a cost control as much as a validation rule: prompt length drives
  // the bill, and a 10,000-character prompt is abuse, not a merchant.
  prompt: z
    .string()
    .transform((s) => s.trim())
    .pipe(
      z
        .string()
        .min(8, "Describe your store in at least 8 characters")
        .max(1000, "Keep your description under 1000 characters"),
    ),
  /**
   * The Dukkanify platform category the merchant chose, if any.
   *
   * Optional so the existing prompt-only path keeps working. When present it is
   * a *domain constraint* handed to the model, never a template key: the ten
   * ids are closed, the catalogue inside the resulting store is not.
   */
  category: z.enum(STORE_CATEGORY_IDS).optional(),
  /**
   * Market pins — both optional, and absent by default.
   *
   * They used to default to en-AE and AED, which quietly made every store a
   * UAE store: "affordable gaming accessories for students in the US" came
   * back priced in dirhams, because the default overwrote the model's own
   * reading of the request after generation.
   *
   * Absent now means *infer from the prompt*, which is what a merchant who
   * wrote "in London" plainly meant. Present means the merchant chose, and the
   * choice wins over anything the model returns — that is the whole reason to
   * keep the fields rather than always inferring.
   */
  locale: z.enum(LOCALES).optional(),
  currency: z.enum(CURRENCIES).optional(),
});
export type GenerationInput = z.infer<typeof GenerationInputSchema>;

/** Streamed generation progress events (bonus: streaming). */
export const GENERATION_STAGES = [
  "generation_started",
  "theme_generated",
  "hero_generated",
  "categories_generated",
  "products_generated",
  "pages_generated",
  "validating",
  "generation_completed",
  "generation_failed",
] as const;
export type GenerationStage = (typeof GENERATION_STAGES)[number];

export interface GenerationEvent {
  stage: GenerationStage;
  message: string;
  /** Present only on generation_completed. */
  store?: StoreDefinition;
  /** Present only on generation_failed — a safe, user-facing sentence. */
  error?: string;
  /**
   * Present only on generation_failed. Stable machine-readable cause
   * ("upstream_timeout", "ai_invalid_output", …) so the client can decide
   * whether to offer a retry without string-matching the message.
   */
  code?: string;
}

/* ── Helpers ─────────────────────────────────────────────────────────────── */

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "store"
  );
}

/**
 * Validate an untrusted object against the contract.
 * Returns a discriminated result so callers handle failure explicitly.
 */
export function parseStoreDefinition(
  data: unknown,
): { ok: true; store: StoreDefinition } | { ok: false; issues: z.ZodIssue[] } {
  const result = StoreDefinitionSchema.safeParse(data);
  if (result.success) return { ok: true, store: result.data };
  return { ok: false, issues: result.error.issues };
}
