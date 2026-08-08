"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  getMe,
  listStores,
  authUrl,
  type AuthUser,
  type StoreSummary,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

/**
 * Post-authentication workspace. Greets the user ("Welcome Abdullah"), lists
 * their stores and offers the prominent "Create Store" CTA. If the user isn't
 * signed in, we prompt Google login.
 */
export default function DashboardPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stores, setStores] = useState<StoreSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailure(null);
    try {
      const me = await getMe();
      setUser(me);
      setStores(await listStores());
    } catch (error) {
      // A 401 is not a failure — it is the signed-out state, and the right
      // response is the sign-in prompt. Anything else (API down, 500, offline)
      // is a genuine error, and showing the login screen for it would send the
      // user round a loop that can never succeed.
      if (error instanceof ApiError && error.isUnauthenticated) {
        setUser(null);
      } else {
        setFailure(
          error instanceof ApiError
            ? error
            : new ApiError(0, "internal_error", "Something went wrong."),
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div
        className="grid min-h-screen place-items-center text-neutral-500"
        role="status"
        aria-live="polite"
      >
        Loading…
      </div>
    );
  }

  if (failure) {
    return (
      <div className="grid min-h-screen place-items-center bg-sand px-6">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-oud">
            We couldn&apos;t load your stores
          </h1>
          <p className="mt-3 text-neutral-600">{failure.message}</p>
          {failure.requestId && (
            <p className="mt-4 font-mono text-xs text-neutral-400">
              Reference: {failure.requestId}
            </p>
          )}
          <Button onClick={() => void load()} variant="gold" className="mt-8">
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="grid min-h-screen place-items-center bg-oud text-sand">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gold">Sign in to Dukkanify</h1>
          <Button asChild variant="gold" size="lg" className="mt-6">
            <a href={authUrl}>Continue with Google</a>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-sand">
      <header className="border-b bg-white px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <span className="font-bold text-oud">Dukkanify</span>
          <a
            href={`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/auth/logout`}
            className="text-sm text-neutral-500"
          >
            Log out
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-oud">
            Welcome {user.name.split(" ")[0]}
          </h1>
          <Button asChild variant="gold">
            <Link href="/builder">+ Create Store</Link>
          </Button>
        </div>

        <section className="mt-10">
          <h2 className="mb-4 text-sm uppercase tracking-widest text-neutral-500">
            Your stores
          </h2>
          {stores.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center text-neutral-500">
              No stores yet. Click “Create Store” to generate your first one.
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {stores.map((s) => (
                <li key={s.id}>
                  {/* `relative` bounds the stretched link below to this card. */}
                  <Card className="relative transition hover:shadow-md">
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between">
                        {/* The whole card is the edit target. `absolute inset-0`
                            stretches the link over the card so the click area is
                            the card, while the anchor text stays the store name
                            for screen readers and the status bar. */}
                        <span className="font-semibold text-oud">
                          <Link
                            href={`/builder?storeId=${encodeURIComponent(s.id)}`}
                            className="after:absolute after:inset-0 hover:underline"
                          >
                            {s.name}
                          </Link>
                        </span>
                        <Badge>{s.status}</Badge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">/{s.slug}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <p className="text-xs text-muted-foreground">
                          Updated {new Date(s.updatedAt).toLocaleDateString()}
                        </p>
                        {s.status === "published" && (
                          // Sits above the stretched link so it wins the click.
                          <Link
                            href={`/store/${encodeURIComponent(s.slug)}`}
                            className="relative z-10 text-xs text-gold underline"
                          >
                            View live →
                          </Link>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
