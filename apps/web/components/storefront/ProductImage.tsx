"use client";

import { useState } from "react";

/**
 * A real photograph for a generated product, with a deterministic fallback.
 *
 * The URL comes from a catalogue curated and verified at development time (see
 * `photo-catalogue.ts`), not from a live search. A live keyword search was
 * tried first and rejected: querying a general photo index returned whatever
 * amateurs had tagged, which put a cow and a Christmas market on a luxury
 * fragrance storefront.
 *
 * The gradient remains for two cases that both matter: a subject nobody
 * photographed, and a third-party CDN having a bad minute. A storefront must
 * never render a broken image, and the fallback still works offline, which is
 * what keeps the component testable.
 */
export function ProductImage({
  seed,
  label,
  accent,
  photo: chosen,
  fallbackPhoto,
}: {
  seed: string;
  label: string;
  accent: string;
  /**
   * The photograph to show, or null for the gradient. Chosen by the caller
   * rather than here: repeats can only be avoided by assigning across the whole
   * grid at once, which a single product cannot see. See `assignPhotos`.
   */
  photo?: string | null;
  /**
   * What to try when `photo` fails to load — normally the curated catalogue
   * entry for this product's subject. A store carrying its own image URLs
   * still gets real photography when one of those URLs rots, which is the
   * difference between a storefront ageing gracefully and going grey.
   */
  fallbackPhoto?: string | null;
}) {
  /** How many candidates have failed: 0 = `photo`, 1 = `fallbackPhoto`, 2 = gradient. */
  const [failures, setFailures] = useState(0);

  const hue = [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  const candidates = [chosen, fallbackPhoto].filter(
    (c): c is string => typeof c === "string" && c.length > 0,
  );
  // Deduped, so a product whose own URL equals the catalogue photo does not
  // spend its second chance re-requesting the image that just failed.
  const unique = [...new Set(candidates)];
  const photo = unique[failures] ?? null;

  if (!photo) {
    return (
      <div
        aria-hidden
        style={{
          background: `linear-gradient(135deg, hsl(${hue} 40% 30%), ${accent})`,
        }}
        className="flex aspect-square w-full items-center justify-center text-2xl font-semibold text-white/90"
      >
        {label.slice(0, 2).toUpperCase()}
      </div>
    );
  }

  /*
   * A plain `img`, not `next/image`. The optimizer would need every photo host
   * declared in `remotePatterns`, and it cannot hand back control when the host
   * fails — which is exactly the behaviour this component exists to guarantee.
   * Native lazy loading covers the reason the lint rule exists.
   */
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={photo}
      src={photo}
      alt={label}
      loading="lazy"
      decoding="async"
      onError={() => setFailures((n) => n + 1)}
      style={{ background: `linear-gradient(135deg, hsl(${hue} 40% 30%), ${accent})` }}
      className="aspect-square w-full object-cover"
    />
  );
}
