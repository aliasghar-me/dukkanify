import { Cairo, Inter, Lato, Playfair_Display, Poppins, Tajawal } from "next/font/google";
import type { Theme } from "@dukkanify/core";

/**
 * The typography half of the generated theme.
 *
 * The contract lets the model pick a heading and body font from a closed enum,
 * so every value here is known at build time — `next/font/google` self-hosts
 * each family, which removes the render-blocking request to Google's CDN and
 * the layout shift that comes with it.
 *
 * `preload: false` is deliberate: a storefront uses exactly two of these six
 * families, and preloading all six would push font bytes ahead of the actual
 * page on every route. They are still self-hosted and still swap in fast; they
 * just aren't hinted to the browser before we know which two a store needs.
 *
 * The Arabic subsets matter — Cairo and Tajawal are the fonts an `ar-AE` store
 * will pick, and without the `arabic` subset the glyphs fall back to a system
 * font and the RTL rendering looks unfinished.
 */

const cairo = Cairo({ subsets: ["arabic", "latin"], display: "swap", preload: false });
const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700"],
  display: "swap",
  preload: false,
});
const playfair = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  preload: false,
});
const inter = Inter({ subsets: ["latin"], display: "swap", preload: false });
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});
const lato = Lato({
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
});

type HeadingFont = Theme["typography"]["headingFont"];
type BodyFont = Theme["typography"]["bodyFont"];

/**
 * Keyed by the schema's enums, so adding a font to the contract is a type error
 * here until it is wired up — the renderer can never be asked for a family it
 * doesn't have.
 */
const HEADING_FAMILIES: Record<HeadingFont, string> = {
  Cairo: cairo.style.fontFamily,
  Tajawal: tajawal.style.fontFamily,
  "Playfair Display": playfair.style.fontFamily,
  Inter: inter.style.fontFamily,
  Poppins: poppins.style.fontFamily,
};

const BODY_FAMILIES: Record<BodyFont, string> = {
  Cairo: cairo.style.fontFamily,
  Tajawal: tajawal.style.fontFamily,
  Inter: inter.style.fontFamily,
  Poppins: poppins.style.fontFamily,
  Lato: lato.style.fontFamily,
};

/** Maps the theme's radius token to a concrete CSS length. */
const RADII: Record<Theme["radius"], string> = {
  none: "0px",
  sm: "0.25rem",
  md: "0.5rem",
  lg: "1rem",
  full: "9999px",
};

/**
 * The CSS custom properties a store's theme contributes. Set once on the
 * renderer's root so every section reads the same values, and so a theme change
 * in the builder repaints the preview without re-rendering component trees.
 */
export function themeStyle(theme: Theme): React.CSSProperties {
  return {
    fontFamily: BODY_FAMILIES[theme.typography.bodyFont],
    "--store-heading": HEADING_FAMILIES[theme.typography.headingFont],
    "--store-radius": RADII[theme.radius],
    "--store-primary": theme.palette.primary,
    "--store-accent": theme.palette.accent,
  } as React.CSSProperties;
}

/** Applied to headings so they use the heading family, not the body family. */
export const headingStyle: React.CSSProperties = {
  fontFamily: "var(--store-heading)",
};

/** Applied to cards, buttons and images so `theme.radius` is actually visible. */
export const radiusStyle: React.CSSProperties = {
  borderRadius: "var(--store-radius)",
};
