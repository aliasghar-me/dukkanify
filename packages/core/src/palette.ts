import { AA_BODY_CONTRAST, AA_LARGE_CONTRAST, contrastRatio } from "./contrast";

/**
 * Deterministic palette correction, so a readable store does not depend on the
 * model guessing a number it was never given.
 *
 * `contrast.ts` decides whether a palette is legible and the contract rejects it
 * when it is not. That is a floor, not a fix: a rejected palette costs the one
 * repair pass, and a second failure throws away the whole generation — the
 * merchant gets no store because a peach was 2.2:1 instead of 3:1. Two of three
 * real production stores failed that check, so this is the common case rather
 * than the edge.
 *
 * Re-asking a model to close a 0.8-ratio gap is expensive and unreliable.
 * Arithmetic closes it exactly, so this runs before validation and the contract
 * stays as the guard for anything that still slips through — a merchant's own
 * edit, most obviously, which never passes through here.
 *
 * **Only lightness moves.** Hue and saturation are the brand; a corrector that
 * "fixed" a store by desaturating it into grey would be solving accessibility by
 * deleting the design. GentleEarth's peach stays a peach — same hue, same
 * saturation, lifted until the text on it can be read.
 */

/** The colour roles a theme carries. Structural, to avoid a cycle with `schema`. */
export interface CorrectablePalette {
  primary: string;
  secondary: string;
  background: string;
  foreground: string;
  accent: string;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}
interface Hsl {
  h: number;
  s: number;
  l: number;
}

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX.test(value);
}

function toRgb(hex: string): Rgb {
  const h = hex.replace("#", "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function toHex({ r, g, b }: Rgb): string {
  const part = (v: number) =>
    Math.round(Math.min(255, Math.max(0, v)))
      .toString(16)
      .padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;

  if (d === 0) return { h: 0, s: 0, l };

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;

  return { h: h * 360, s, l };
}

function hslToRgb({ h, s, l }: Hsl): Rgb {
  if (s === 0) {
    const v = l * 255;
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hk = h / 360;

  const component = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  return {
    r: component(hk + 1 / 3) * 255,
    g: component(hk) * 255,
    b: component(hk - 1 / 3) * 255,
  };
}

/**
 * The nearest lightness, in either direction, at which `color` clears `minimum`
 * against `background` — hue and saturation held.
 *
 * Scanned exhaustively in 1% steps rather than stepped in one direction. A
 * mid-tone background can be escaped by going lighter *or* darker, and the
 * smaller move is the one that keeps the palette closest to what was designed;
 * a one-directional walk would sometimes cross the whole range to reach a
 * threshold that was two steps the other way.
 *
 * A solution always exists: the scan includes l=0 and l=100, which are black and
 * white whatever the hue, and every background clears 4.5:1 against at least one
 * of them.
 */
function nearestReadable(color: string, background: string, minimum: number): string {
  if (contrastRatio(color, background) >= minimum) return color;

  const { h, s, l } = rgbToHsl(toRgb(color));
  const from = Math.round(l * 100);

  let best: { hex: string; distance: number } | null = null;
  for (let step = 0; step <= 100; step++) {
    const candidate = toHex(hslToRgb({ h, s, l: step / 100 }));
    if (contrastRatio(candidate, background) < minimum) continue;

    const distance = Math.abs(step - from);
    if (!best || distance < best.distance) best = { hex: candidate, distance };
  }

  // Unreachable in practice — see the note above — but a corrector that can
  // return `undefined` is worse than one that falls back to the poles.
  if (!best) {
    const black = "#000000";
    const white = "#ffffff";
    return contrastRatio(black, background) >= contrastRatio(white, background)
      ? black
      : white;
  }
  return best.hex;
}

/**
 * A palette that satisfies the contract's contrast rule.
 *
 * Corrects exactly the two roles the contract checks, against the same
 * thresholds, so this can never "fix" a palette into one the validator still
 * rejects — the numbers come from `contrast.ts` rather than being restated.
 *
 * `background` is never moved: it is the largest area on the page and the one
 * the merchant is most likely to have chosen deliberately, so the text moves to
 * meet it rather than the other way round. `primary` and `secondary` are not
 * checked by the contract — primary is a button fill carrying its own label —
 * and are passed through untouched.
 */
export function correctPalette(palette: CorrectablePalette): CorrectablePalette {
  return {
    ...palette,
    foreground: nearestReadable(palette.foreground, palette.background, AA_BODY_CONTRAST),
    accent: nearestReadable(palette.accent, palette.background, AA_LARGE_CONTRAST),
  };
}
