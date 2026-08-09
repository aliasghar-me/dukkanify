"use client";

import { Button } from "@/components/ui/button";
import { useTranslation } from "@/components/i18n/LocaleProvider";

/**
 * Someone else changed this store while it is open here.
 *
 * Shown rather than applied. Pulling the change in automatically would discard
 * whatever is being typed in this tab — so this is the same choice the 409
 * conflict offers, only offered *before* more work is done on a stale base
 * rather than after.
 *
 * Hidden while a conflict prompt is up: that prompt is the more urgent version
 * of the same news, and two banners saying it would be noise.
 */
export function LiveChangeNotice({
  busy,
  hasLocalEdits,
  onReload,
}: {
  busy: boolean;
  hasLocalEdits: boolean;
  onReload: () => void;
}) {
  const { t } = useTranslation();

  // Pistachio: news, not a demand. Saffron is reserved for the conflict prompt,
  // where the merchant actually has to choose something.
  return (
    <div
      role="status"
      className="space-y-2 rounded border border-pistachio/40 bg-pistachio/10 p-3"
    >
      <p className="text-sm text-sand">This store was just updated somewhere else.</p>
      <p className="text-xs text-sand/70">
        {hasLocalEdits
          ? "Loading it will discard your unsaved edits. Saving instead will ask you which version to keep."
          : "You have no unsaved edits, so loading it is safe."}
      </p>
      <Button
        onClick={onReload}
        disabled={busy}
        size="sm"
        variant="outline"
        className="w-full border-pistachio/30 bg-transparent text-sand hover:bg-sand/10 hover:text-sand"
      >
        {t("live.loadLatest")}
      </Button>
    </div>
  );
}
