"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ApiError, getMe, listStores, type AuthUser, type StoreSummary } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AppShell } from "@/components/shell/AppShell";
import { t as resolveText, type LocalizedText } from "@dukkanify/core";
import { useTranslation } from "@/components/i18n/LocaleProvider";

/**
 * Every store on the account, in one place.
 *
 * The dashboard already listed stores, so this is not a second copy of it —
 * the dashboard is the landing surface (greeting, one call to action, recent
 * work) and this is the full inventory. The navigation promised "My stores"
 * and had nowhere to send anyone, which is the actual defect being fixed.
 *
 * Ownership is not enforced here. `listStores` is scoped to the session on the
 * server, so this page cannot be made to show someone else's stores by editing
 * a URL — there is no id in it to edit.
 */
export default function StoresPage() {
  const { t, locale } = useTranslation();

  // A store's name is bilingual; this list is dashboard chrome, so it resolves
  // against the *interface* language rather than the store's own. That is the
  // one place the two rules differ: a storefront always speaks its own language,
  // but a merchant scanning their own list should read it in theirs. `t` falls
  // back to whichever language exists, so a single-language store still shows
  // its name rather than a blank row.
  const storeName = (value: LocalizedText) => resolveText(value, locale);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stores, setStores] = useState<StoreSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailure(null);
    try {
      setUser(await getMe());
      setStores((await listStores()).items);
    } catch (error) {
      if (error instanceof ApiError && error.isUnauthenticated) {
        // The dashboard owns the sign-in screen; sending an unauthenticated
        // visitor there keeps one implementation of it rather than two.
        window.location.href = "/dashboard";
        return;
      }
      setFailure(error instanceof ApiError ? error.message : t("dashboard.genericError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AppShell user={user ? { name: user.name, email: user.email } : undefined}>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-semibold text-oud sm:text-3xl">
              {t("stores.title")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {loading
                ? t("stores.subtitle")
                : `${stores.length} ${stores.length === 1 ? t("stores.countOne") : t("stores.count")}`}
            </p>
          </div>
          <Button asChild variant="gold">
            <Link href="/builder">+ {t("dashboard.createStore")}</Link>
          </Button>
        </div>

        {/* Skeletons rather than a spinner: the row height is known, so the
            page does not jump when the data lands. */}
        {loading && (
          <ul className="mt-8 space-y-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <li key={i} className="h-[4.5rem] animate-pulse rounded-lg bg-oud/5" />
            ))}
          </ul>
        )}

        {!loading && failure && (
          <div
            role="alert"
            className="mt-8 rounded-lg border border-rose-300 bg-rose-50 p-6 text-center"
          >
            <p className="text-sm text-rose-900">{failure}</p>
            <Button onClick={() => void load()} variant="outline" className="mt-4">
              {t("system.tryAgain")}
            </Button>
          </div>
        )}

        {!loading && !failure && stores.length === 0 && (
          <div className="mt-8 rounded-lg border border-dashed p-12 text-center">
            <h2 className="font-display text-lg text-oud">{t("stores.emptyTitle")}</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              {t("stores.emptyBody")}
            </p>
            <Button asChild variant="gold" className="mt-6">
              <Link href="/builder">{t("dashboard.emptyAction")}</Link>
            </Button>
          </div>
        )}

        {!loading && !failure && stores.length > 0 && (
          // A list of rows, not a grid of cards: these are records with the
          // same three facts each, and a table-like rhythm reads faster than
          // nine identical boxes.
          <ul className="mt-8 divide-y divide-oud/10 border-y border-oud/10">
            {stores.map((store) => (
              <li
                key={store.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <h2 className="truncate font-display text-base text-oud">
                      {storeName(store.name)}
                    </h2>
                    <Badge className="shrink-0">
                      {store.status === "published"
                        ? t("publish.live")
                        : t("publish.draft")}
                    </Badge>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                    /{store.slug}
                  </p>
                </div>

                <p className="text-xs text-muted-foreground">
                  {t("dashboard.updated")}{" "}
                  {new Date(store.updatedAt).toLocaleDateString()}
                </p>

                <div className="flex items-center gap-2">
                  {store.status === "published" && (
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/store/${store.slug}`}>{t("stores.open")}</Link>
                    </Button>
                  )}
                  <Button asChild size="sm">
                    <Link href={`/builder?storeId=${store.id}`}>
                      {t("dashboard.edit")}
                    </Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </AppShell>
  );
}
