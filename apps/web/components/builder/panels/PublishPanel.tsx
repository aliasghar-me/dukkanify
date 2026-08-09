"use client";

import type { StoreStatus } from "@dukkanify/core";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/components/i18n/LocaleProvider";

/**
 * Publish state and its one control.
 *
 * Separate from saving on purpose: taking a store live is a decision, not a
 * side effect of editing it, and the API enforces the same split.
 */
export function PublishPanel({
  status,
  slug,
  busy,
  onToggle,
}: {
  status: StoreStatus;
  slug: string;
  busy: boolean;
  onToggle: () => void;
}) {
  const live = status === "published";
  const { t } = useTranslation();

  return (
    <div className="space-y-2 rounded-md border border-pistachio/20 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono uppercase tracking-widest text-pistachio/70">
          {t("publish.status")}
        </span>
        {/* Live is stated in the palette's emphasis colour; draft is stated
            quietly. The difference has to survive being read at a glance. */}
        <span className={live ? "font-medium text-pistachio" : "text-sand/50"}>
          {status}
        </span>
      </div>
      <Button
        onClick={onToggle}
        disabled={busy}
        variant={live ? "outline" : "gold"}
        className={
          live
            ? "w-full border-pistachio/25 bg-transparent text-sand hover:bg-sand/10 hover:text-sand"
            : "w-full"
        }
      >
        {live ? t("publish.unpublish") : t("publish.publishStore")}
      </Button>
      {live && (
        <a
          href={`/store/${slug}`}
          target="_blank"
          rel="noreferrer"
          className="block text-center text-xs text-gold underline"
        >
          {t("publish.viewLiveStorefront")} →
        </a>
      )}
    </div>
  );
}
