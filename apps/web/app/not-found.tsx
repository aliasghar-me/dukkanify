import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Shown for unknown routes and for any `notFound()` call — including an
 * unpublished or non-existent storefront slug, which must be indistinguishable
 * from "no such store" so a slug cannot be probed for existence.
 */
export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-oud px-6 text-sand">
      <div className="max-w-md text-center">
        <p className="text-sm uppercase tracking-[0.3em] text-gold/80">404</p>
        <h1 className="mt-4 text-3xl font-bold">This page doesn&apos;t exist</h1>
        <p className="mt-3 text-sand/70">
          The store you&apos;re looking for may have been unpublished, renamed, or never
          existed.
        </p>
        <Button asChild variant="gold" className="mt-8">
          <Link href="/">Back to Dukkanify</Link>
        </Button>
      </div>
    </main>
  );
}
