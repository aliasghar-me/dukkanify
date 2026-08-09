"use client";

import { useState } from "react";
import type { StoreDefinition } from "@dukkanify/core";
import { StoreRenderer } from "@/components/storefront/StoreRenderer";
import { useTranslation } from "@/components/i18n/LocaleProvider";

/**
 * Chrome around the live preview.
 *
 * The preview was a storefront floating in a dark pane with no indication of
 * what it was or how to move around it. Page switching was only possible
 * through the storefront's own navigation, which is the shopper's control, not
 * the merchant's — and there was no way to see the thing at phone width, which
 * is where most of their customers will meet it.
 *
 * So: page tabs on the left, the public address in the middle, viewport on the
 * right. It reads as a browser without pretending to be one, which is the point
 * — the merchant should know they are looking at their shop, not at Dukkanify.
 */

const VIEWPORTS = [
  { id: "desktop", key: "builder.viewportDesktop", width: null },
  { id: "mobile", key: "builder.viewportMobile", width: 390 },
] as const;

type ViewportId = (typeof VIEWPORTS)[number]["id"];

export function PreviewFrame({
  store,
  pageSlug,
  onNavigate,
  slug,
}: {
  store: StoreDefinition;
  pageSlug?: string;
  onNavigate: (slug: string) => void;
  /** The public slug, once the store has been saved. */
  slug?: string;
}) {
  const { t } = useTranslation();
  const [viewport, setViewport] = useState<ViewportId>("desktop");
  const active = pageSlug ?? store.pages.find((p) => p.type === "home")?.slug;
  const width = VIEWPORTS.find((v) => v.id === viewport)?.width ?? null;

  return (
    <div className="flex h-full min-h-0 flex-col bg-ink">
      {/* Chrome stays left-to-right even for an Arabic store: it belongs to the
          builder, not to the storefront, and the storefront sets its own dir. */}
      <div
        dir="ltr"
        className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-pistachio/15 px-3 py-2 sm:px-4"
      >
        <nav aria-label={t("builder.previewPage")} className="flex items-center gap-0.5">
          {store.pages.map((page) => {
            const current = page.slug === active;
            return (
              <button
                key={page.slug}
                type="button"
                onClick={() => onNavigate(page.slug)}
                aria-current={current ? "page" : undefined}
                className={`rounded px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                  current
                    ? "bg-sand/10 text-sand"
                    : "text-sand/50 hover:bg-sand/[0.06] hover:text-sand/80"
                }`}
              >
                {/* The page's own title can be Arabic and arbitrarily long; the
                    type is the stable, short thing to label a tab with. */}
                {page.type === "home"
                  ? t("builder.pageHome")
                  : page.type === "about"
                    ? t("builder.pageAbout")
                    : t("builder.pageContact")}
              </button>
            );
          })}
        </nav>

        {slug && (
          <span className="hidden truncate font-mono text-[10px] text-sand/30 md:inline">
            /store/{slug}
          </span>
        )}

        <div className="ms-auto flex items-center rounded-md border border-pistachio/20">
          {VIEWPORTS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setViewport(v.id)}
              aria-pressed={viewport === v.id}
              className={`px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors first:rounded-s-md last:rounded-e-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                viewport === v.id
                  ? "bg-sand/10 text-sand"
                  : "text-sand/45 hover:text-sand/75"
              }`}
            >
              {t(v.key)}
            </button>
          ))}
        </div>
      </div>

      {/* The stage. In mobile the storefront is constrained rather than scaled,
          so what the merchant sees is the real layout at that width — a scaled
          screenshot would hide exactly the wrapping problems they are looking
          for. */}
      <div className="min-h-0 flex-1 overflow-auto">
        <div
          className={width ? "mx-auto my-4 w-full px-3" : "h-full"}
          style={width ? { maxWidth: width } : undefined}
        >
          <div
            className={
              width
                ? "overflow-hidden rounded-[1.25rem] border border-pistachio/20 shadow-2xl shadow-black/40"
                : "h-full"
            }
          >
            <StoreRenderer store={store} pageSlug={pageSlug} onNavigate={onNavigate} />
          </div>
        </div>
      </div>
    </div>
  );
}
