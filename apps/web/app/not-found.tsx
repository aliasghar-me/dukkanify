import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getUiLocale } from "@/lib/i18n/locale";
import { DICTIONARIES } from "@/lib/i18n/dictionaries";

/**
 * Shown for unknown routes and for any `notFound()` call — including an
 * unpublished or non-existent storefront slug, which must be indistinguishable
 * from "no such store" so a slug cannot be probed for existence.
 */
export default async function NotFound() {
  const t = DICTIONARIES[await getUiLocale()];

  return (
    <main className="grid min-h-screen place-items-center bg-oud px-6 text-sand">
      <div className="max-w-md text-center">
        <p className="text-sm uppercase tracking-[0.3em] text-gold/80">
          {t["system.notFoundEyebrow"]}
        </p>
        <h1 className="mt-4 text-3xl font-bold">{t["system.notFoundTitle"]}</h1>
        <p className="mt-3 text-sand/70">{t["system.notFoundBody"]}</p>
        <Button asChild variant="gold" className="mt-8">
          <Link href="/">{t["system.backToDukkanify"]}</Link>
        </Button>
      </div>
    </main>
  );
}
