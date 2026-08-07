"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getMe, listStores, authUrl, type AuthUser, type StoreSummary } from "@/lib/api";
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

  useEffect(() => {
    (async () => {
      try {
        const me = await getMe();
        setUser(me);
        setStores(await listStores());
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return <div className="grid min-h-screen place-items-center text-neutral-500">Loading…</div>;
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
          <a href={`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/auth/logout`} className="text-sm text-neutral-500">
            Log out
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-oud">Welcome {user.name.split(" ")[0]}</h1>
          <Button asChild variant="gold">
            <Link href="/builder">+ Create Store</Link>
          </Button>
        </div>

        <section className="mt-10">
          <h2 className="mb-4 text-sm uppercase tracking-widest text-neutral-500">Your stores</h2>
          {stores.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center text-neutral-500">
              No stores yet. Click “Create Store” to generate your first one.
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {stores.map((s) => (
                <li key={s.id}>
                  <Card>
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-oud">{s.name}</span>
                        <Badge>{s.status}</Badge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">/{s.slug}</p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Updated {new Date(s.updatedAt).toLocaleDateString()}
                      </p>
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
