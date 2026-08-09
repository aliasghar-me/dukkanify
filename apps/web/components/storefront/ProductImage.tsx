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
}) {
  const [failed, setFailed] = useState(false);

  const hue = [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  const photo = failed ? null : (chosen ?? null);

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
      src={photo}
      alt={label}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      style={{ background: `linear-gradient(135deg, hsl(${hue} 40% 30%), ${accent})` }}
      className="aspect-square w-full object-cover"
    />
  );
}
