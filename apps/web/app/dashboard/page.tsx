"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  devLogin,
  getAuthProviders,
  getMe,
  listStores,
  authUrl,
  logoutUrl,
  type AuthProviders,
  type AuthUser,
  type StoreSummary,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";

/**
 * Post-authentication workspace. Greets the user ("Welcome Abdullah"), lists
 * their stores and offers the prominent "Create Store" CTA. If the user isn't
 * signed in, we prompt Google login.
 */
export default function DashboardPage() {
  const { t, locale } = useTranslation();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stores, setStores] = useState<StoreSummary[]>([]);
  /** Cursor for the next page, or null once the list is exhausted. */
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<ApiError | null>(null);
  /** Which sign-in methods this deployment can complete. Null until known. */
  const [providers, setProviders] = useState<AuthProviders | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailure(null);
    try {
      const me = await getMe();
      setUser(me);
      const page = await listStores();
      setStores(page.items);
      setNextCursor(page.nextCursor);
    } catch (error) {
      // A 401 is not a failure — it is the signed-out state, and the right
      // response is the sign-in prompt. Anything else (API down, 500, offline)
      // is a genuine error, and showing the login screen for it would send the
      // user round a loop that can never succeed.
      if (error instanceof ApiError && error.isUnauthenticated) {
        setUser(null);
        // Only needed on the signed-out path, and a failure here must not
        // replace the sign-in screen with an error — it just means we fall
        // back to offering Google.
        setProviders(await getAuthProviders().catch(() => null));
      } else {
        setFailure(
          error instanceof ApiError
            ? error
            : new ApiError(0, "internal_error", t("dashboard.genericError")),
        );
      }
    } finally {
      setLoading(false);
    }
  }, [t]);

  /**
   * Append the next page. A failure here shows inline rather than through
   * `failure`, which replaces the whole screen — losing the stores already on
   * it because page two timed out would be a worse outcome than a retry link.
   */
  const loadMore = useCallback(async () => {
    if (!nextCursor) return;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = await listStores(nextCursor);
      setStores((current) => [...current, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (error) {
      setMoreError(
        error instanceof ApiError ? error.message : t("dashboard.loadMoreError"),
      );
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, t]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div
        className="grid min-h-screen place-items-center text-muted-foreground"
        role="status"
        aria-live="polite"
      >
        {t("dashboard.loading")}
      </div>
    );
  }

  if (failure) {
    return (
      <div className="grid min-h-screen place-items-center bg-sand px-6">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-oud">{t("dashboard.loadFailed")}</h1>
          <p className="mt-3 text-muted-foreground">{failure.message}</p>
          {failure.requestId && (
            <p className="mt-4 font-mono text-xs text-muted-foreground/70">
              {t("system.errorReference")}: {failure.requestId}
            </p>
          )}
          <Button onClick={() => void load()} variant="gold" className="mt-8">
            {t("system.tryAgain")}
          </Button>
        </div>
      </div>
    );
  }

  if (!user) return <SignIn providers={providers} onSignedIn={load} />;

  return (
    <div className="min-h-screen bg-sand">
      {/* The green band from the landing page carries through, so signing in
          does not feel like arriving at a different product. */}
      <header className="bg-oud px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          {/* One wordmark, in the language being read — the same fix the landing
              page needed. Setting both scripts side by side shows off the
              bilingual typography and leaves every visitor reading half a
              brand. */}
          <Link href="/" className="flex items-baseline gap-2.5">
            {locale === "ar" ? (
              <span className="font-kufi text-lg text-sand">{t("nav.brand")}</span>
            ) : (
              <span className="font-display font-semibold text-sand">
                {t("nav.brand")}
              </span>
            )}
          </Link>

          <div className="flex items-center gap-3 text-pistachio">
            <LanguageSwitcher compact />
            <a
              href={logoutUrl}
              className="font-mono text-xs uppercase tracking-widest text-pistachio hover:text-sand"
            >
              {t("nav.logout")}
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        {/* A long first name and the CTA do not share a 320px line. */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-2xl font-semibold text-oud sm:text-3xl">
            {t("dashboard.welcome")} {user.name.split(" ")[0]}
          </h1>
          <Button asChild variant="gold">
            <Link href="/builder">+ {t("dashboard.createStore")}</Link>
          </Button>
        </div>

        <section className="mt-10">
          <h2 className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            {t("dashboard.yourStores")}
          </h2>
          {stores.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">
              {t("dashboard.emptyTitle")}
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {stores.map((s) => (
                <li key={s.id}>
                  {/* `relative` bounds the stretched link below to this card. */}
                  <Card className="relative transition hover:shadow-md">
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between gap-3">
                        {/* The whole card is the edit target. `absolute inset-0`
                            stretches the link over the card so the click area is
                            the card, while the anchor text stays the store name
                            for screen readers and the status bar.

                            `min-w-0` lets the name truncate instead of pushing
                            the status badge off the card on a narrow screen —
                            a flex item's default min-width is its content. */}
                        <span className="min-w-0 truncate font-semibold text-oud">
                          <Link
                            href={`/builder?storeId=${encodeURIComponent(s.id)}`}
                            className="after:absolute after:inset-0 hover:underline"
                          >
                            {s.name}
                          </Link>
                        </span>
                        <Badge className="shrink-0">
                          {s.status === "published"
                            ? t("publish.live")
                            : t("publish.draft")}
                        </Badge>
                      </div>
                      <p className="mt-1 truncate text-sm text-muted-foreground">
                        /{s.slug}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <p className="text-xs text-muted-foreground">
                          {t("dashboard.updated")}{" "}
                          {new Date(s.updatedAt).toLocaleDateString()}
                        </p>
                        {s.status === "published" && (
                          // Sits above the stretched link so it wins the click.
                          <Link
                            href={`/store/${encodeURIComponent(s.slug)}`}
                            className="relative z-10 text-xs text-gold underline"
                          >
                            {t("dashboard.viewLive")} →
                          </Link>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}

          {nextCursor && (
            <div className="mt-6 text-center">
              <Button
                onClick={() => void loadMore()}
                disabled={loadingMore}
                variant="outline"
              >
                {loadingMore ? t("dashboard.loading") : t("dashboard.loadMore")}
              </Button>
            </div>
          )}

          {moreError && (
            <p className="mt-4 text-center text-sm text-red-600" role="alert">
              {moreError}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}

/**
 * Sign-in screen.
 *
 * It offers only the methods the API reports it can complete. Previously it
 * showed "Continue with Google" unconditionally, so the documented default
 * install — which ships without OAuth credentials — dead-ended on a 503 with no
 * other way in.
 */
function SignIn({
  providers,
  onSignedIn,
}: {
  providers: AuthProviders | null;
  onSignedIn: () => void | Promise<void>;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Until the probe answers, assume Google — it is the real method, and showing
  // nothing would look broken.
  const showGoogle = providers?.google ?? true;
  const showDevLogin = providers?.devLogin ?? false;

  async function signInAsDemoUser() {
    setBusy(true);
    setError(null);
    try {
      await devLogin();
      await onSignedIn();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("auth.signInError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-oud px-6 text-sand">
      <div className="w-full max-w-sm text-center">
        <p lang="ar" dir="rtl" className="font-kufi text-2xl text-pistachio">
          دُكّانِفاي
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-sand">
          {t("auth.signInTitle")}
        </h1>
        {/* There is no separate sign-up because there is no separate account to
            create: the first Google login upserts the user. Saying so is better
            than adding a second button that would do exactly the same thing —
            people look for "sign up" and conclude it is missing. */}
        <p className="mt-2 text-sm text-sand/60">{t("auth.signInHint")}</p>

        {showGoogle && (
          <Button asChild variant="gold" size="lg" className="mt-6 w-full">
            <a href={authUrl}>{t("auth.continueWithGoogle")}</a>
          </Button>
        )}

        {showDevLogin && (
          <>
            <Button
              onClick={() => void signInAsDemoUser()}
              disabled={busy}
              size="lg"
              variant="outline"
              className="mt-3 w-full border-pistachio/30 bg-transparent text-sand hover:bg-sand/10 hover:text-sand"
            >
              {busy ? t("auth.signingIn") : t("auth.continueAsDemo")}
            </Button>
            <p className="mt-3 text-xs text-sand/50">
              Development sign-in, enabled by ENABLE_DEV_LOGIN. Not available in
              production.
            </p>
          </>
        )}

        {!showGoogle && !showDevLogin && (
          <p className="mt-6 text-sm text-sand/70">
            No sign-in method is configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET
            in .env, or ENABLE_DEV_LOGIN=true for local development.
          </p>
        )}

        {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
      </div>
    </div>
  );
}
