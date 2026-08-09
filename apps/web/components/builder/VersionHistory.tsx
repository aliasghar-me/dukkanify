"use client";

import { useCallback, useEffect, useState } from "react";
import {
  listStoreVersions,
  restoreStoreVersion,
  type SavedStore,
  type StoreVersionSummary,
} from "@/lib/api";
import { revalidateStorefront } from "@/app/builder/actions";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/components/i18n/LocaleProvider";

/**
 * Version history for a saved store.
 *
 * Every save already appended an immutable snapshot; this is the surface that
 * makes them useful. Restoring appends a *new* version rather than rewinding,
 * so the state you restored over is still there to go back to.
 *
 * `refreshKey` changes whenever the parent saves or publishes, which is what
 * reloads the list — the component doesn't poll.
 */
export function VersionHistory({
  storeId,
  refreshKey,
  onRestored,
}: {
  storeId: string;
  refreshKey: number;
  onRestored: (store: SavedStore) => void;
}) {
  const { t } = useTranslation();

  const [versions, setVersions] = useState<StoreVersionSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setVersions(await listStoreVersions(storeId));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("versions.loadFailed"));
    }
  }, [storeId, t]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  async function restore(version: number) {
    setBusy(true);
    setError(null);
    try {
      const restored = await restoreStoreVersion(storeId, version);
      // The whole persisted store, not just its definition: a restore mints a
      // new version, so the parent's concurrency token and section ids are both
      // stale and it needs the fresh ones.
      onRestored(restored);
      if (restored.status === "published") await revalidateStorefront(restored.slug);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("versions.restoreFailed"));
    } finally {
      setBusy(false);
    }
  }

  if (versions.length === 0 && !error) return null;

  return (
    <details className="rounded-md bg-ink/40 p-3">
      <summary className="cursor-pointer text-xs uppercase tracking-widest text-pistachio/80">
        {t("versions.history")} ({versions.length})
      </summary>

      {error && <p className="mt-2 text-xs text-rose-200">{error}</p>}

      <ul className="mt-3 space-y-2">
        {versions.map((v, index) => (
          <li key={v.version} className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs text-sand/80">
                v{v.version} · {v.label}
              </p>
              <p className="text-[11px] text-sand/50">
                {new Date(v.createdAt).toLocaleString()}
              </p>
            </div>
            {/* The newest version is what's already loaded, so restoring it
                would append an identical snapshot for no benefit. */}
            {index === 0 ? (
              <span className="shrink-0 text-[11px] text-sand/40">
                {t("versions.current")}
              </span>
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => restore(v.version)}
                className="h-7 shrink-0 border-pistachio/25 bg-transparent text-xs text-sand hover:bg-sand/10 hover:text-sand"
              >
                {t("versions.restore")}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
