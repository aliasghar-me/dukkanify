import Link from "next/link";

/**
 * Storefront-specific 404. Says nothing about whether the slug exists but is
 * unpublished, versus never having existed — both are the same answer here,
 * which is what stops a slug from being probed.
 */
export default function StoreNotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-sand px-6">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-bold text-oud">Store not found</h1>
        <p className="mt-3 text-muted-foreground">
          This storefront isn&apos;t published, or the link is out of date.
        </p>
        <Link
          href="/"
          className="mt-8 inline-block rounded-md bg-gold px-5 py-2.5 font-medium text-oud focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          Build your own with Dukkanify
        </Link>
      </div>
    </main>
  );
}
