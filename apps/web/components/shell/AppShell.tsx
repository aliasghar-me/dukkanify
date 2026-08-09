"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import { AccountMenu } from "./AccountMenu";
import { MobileNav } from "./MobileNav";
import { APP_NAV } from "./nav-items";

/**
 * One chrome for every authenticated page.
 *
 * The dashboard and the builder each had their own header, which meant the
 * brand, the language control and the account both looked and behaved
 * differently depending on where you happened to be — and logout existed on
 * exactly one of them. This is the single answer to "where am I, where can I
 * go, and how do I get out".
 *
 * The builder does not use it: a full-bleed editor needs its own bar with save
 * and publish in it. It composes the same `AccountMenu` and `LanguageSwitcher`
 * instead, so the pieces stay identical even where the arrangement differs.
 */
export function AppShell({
  user,
  children,
}: {
  user?: { name: string; email?: string };
  children: React.ReactNode;
}) {
  const { t, locale } = useTranslation();
  const pathname = usePathname() ?? "";
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  return (
    <div className="min-h-screen bg-sand">
      <header className="bg-oud">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
          <Link href="/dashboard" className="shrink-0">
            {locale === "ar" ? (
              <span className="font-kufi text-lg text-sand">{t("nav.brand")}</span>
            ) : (
              <span className="font-display font-semibold text-sand">
                {t("nav.brand")}
              </span>
            )}
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {APP_NAV.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  // Active state is a background *and* a weight change, never
                  // colour alone — colour is not available to everyone.
                  className={`rounded-md px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                    active
                      ? "bg-sand/10 font-medium text-sand"
                      : "text-sand/65 hover:bg-sand/[0.06] hover:text-sand"
                  }`}
                >
                  {t(item.key)}
                </Link>
              );
            })}
          </nav>

          <div className="ms-auto flex items-center gap-2">
            <div className="hidden text-sand lg:block">
              <LanguageSwitcher compact />
            </div>
            {user && (
              <div className="hidden lg:block">
                <AccountMenu name={user.name} email={user.email} />
              </div>
            )}

            <button
              ref={menuButton}
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={t("nav.openMenu")}
              aria-expanded={menuOpen}
              className="rounded-md border border-pistachio/25 px-2.5 py-1.5 text-sand transition-colors hover:bg-sand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold lg:hidden"
            >
              <span aria-hidden>☰</span>
            </button>
          </div>
        </div>
      </header>

      <MobileNav
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        items={APP_NAV}
        currentPath={pathname}
        user={user}
        triggerRef={menuButton}
      />

      {children}
    </div>
  );
}
