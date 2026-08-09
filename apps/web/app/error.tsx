"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/components/i18n/LocaleProvider";

/**
 * Root error boundary.
 *
 * Next.js renders this instead of a blank page when a segment throws. The user
 * gets a sentence and a way forward; the actual error goes to the console (and,
 * in production, wherever `reportError` is wired). Showing `error.message`
 * directly would put "Cannot read properties of undefined" in front of a
 * merchant — which the QA gate treats as a defect, correctly.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useTranslation();

  useEffect(() => {
    console.error("Unhandled error boundary:", error);
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center bg-sand px-6">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-bold text-oud">{t("system.errorTitle")}</h1>
        <p className="mt-3 text-muted-foreground">{t("system.errorBody")}</p>
        {error.digest && (
          <p className="mt-4 font-mono text-xs text-muted-foreground/70">
            {t("system.errorReference")}: {error.digest}
          </p>
        )}
        <div className="mt-8 flex justify-center gap-3">
          <Button onClick={reset} variant="gold">
            {t("system.tryAgain")}
          </Button>
          <Button asChild variant="outline">
            <a href="/dashboard">{t("system.backToDashboard")}</a>
          </Button>
        </div>
      </div>
    </main>
  );
}
