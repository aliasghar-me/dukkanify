/**
 * WCAG contrast, so a generated palette cannot be unreadable.
 *
 * This exists because it happened: a live storefront came back with
 * `background: #EFEDED` and `foreground: #FFFFFF` — a ratio of about 1.1:1.
 * Every product name and section heading rendered white on near-white. The
 * store was valid by every other rule, persisted happily, and was invisible.
 *
 * Colour is the one part of a generated theme with no natural floor: the model
 * picks five hex values that look plausible individually and can be mutually
 * illegible. Nothing downstream can recover from it, because the renderer is
 * doing exactly what it was told.
 */

/** Minimum for body text — WCAG AA. */
export const AA_BODY_CONTRAST = 4.5;
/** Minimum for large text, headings and UI accents — WCAG AA large. */
export const AA_LARGE_CONTRAST = 3;

function channel(value: number): number {
  const c = value / 255;
  // The sRGB transfer function. Not a shortcut worth taking: linearising with
  // a plain divide overstates dark-colour contrast badly.
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Relative luminance, per WCAG 2.x. */
function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const r = channel(parseInt(full.slice(0, 2), 16));
  const g = channel(parseInt(full.slice(2, 4), 16));
  const b = channel(parseInt(full.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Contrast ratio between two hex colours, from 1 (identical) to 21
 * (black on white). Symmetric — which colour is text and which is background
 * does not change the number.
 */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}
