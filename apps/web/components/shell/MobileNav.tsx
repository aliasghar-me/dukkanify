"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { logoutUrl } from "@/lib/api";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import type { NavItem } from "./nav-items";

/**
 * The narrow-screen navigation panel.
 *
 * A menu that opens is easy; a menu that opens *correctly* is the work. Escape
 * closes it, focus is trapped inside while it is open and restored to the
 * trigger when it closes, the page behind it does not scroll, and choosing an
 * item closes it. Each of those is the difference between a menu and a trap —
 * a keyboard user who tabs out of an open overlay into the page underneath has
 * no way of knowing where they are.
 *
 * `end-0` and logical spacing throughout, so it hangs off the correct edge in
 * Arabic without a mirrored copy of the styles.
 */
export function MobileNav({
  open,
  onClose,
  items,
  currentPath,
  user,
  triggerRef,
}: {
  open: boolean;
  onClose: () => void;
  items: readonly NavItem[];
  currentPath: string;
  user?: { name: string; email?: string };
  /** Focus returns here on close. */
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const { t } = useTranslation();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    // Captured now, not read in the cleanup. By the time cleanup runs the ref
    // may point somewhere else entirely, and focus restoration is the whole
    // reason the cleanup exists — restoring to the wrong element is worse than
    // not restoring at all, because the user is silently moved.
    const restoreTo = triggerRef.current;
    // The panel itself takes focus first, so the next Tab lands on the first
    // item rather than somewhere in the page behind.
    panel.current?.focus();

    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";

    function focusable(): HTMLElement[] {
      return Array.from(
        panel.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const nodes = focusable();
      if (nodes.length === 0) return;
      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      const active = document.activeElement;

      // Wrap at both ends. Without this, Tab walks out of the overlay and into
      // the inert page behind it.
      if (event.shiftKey && (active === first || active === panel.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      (restoreTo ?? previouslyFocused)?.focus();
    };
  }, [open, onClose, triggerRef]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      {/* A scrim that closes on tap, hidden from the accessibility tree — the
          Escape key and the close button are the announced ways out. */}
      <div
        aria-hidden
        onClick={onClose}
        className="absolute inset-0 bg-ink/70 backdrop-blur-sm"
      />

      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={t("nav.openMenu")}
        tabIndex={-1}
        className="absolute inset-y-0 end-0 flex w-[min(20rem,85vw)] flex-col border-s border-pistachio/20 bg-oud p-5 shadow-2xl focus:outline-none"
      >
        <div className="flex items-center justify-between">
          <span className="font-display text-sand">{t("nav.brand")}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("nav.closeMenu")}
            className="rounded-md border border-pistachio/25 px-2.5 py-1 text-sm text-sand transition-colors hover:bg-sand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            ✕
          </button>
        </div>

        <nav aria-label={t("nav.openMenu")} className="mt-6 flex flex-col gap-1">
          {items.map((item) => {
            const active = currentPath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={active ? "page" : undefined}
                className={`rounded-md px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                  active
                    ? "bg-sand/10 font-medium text-sand"
                    : "text-sand/70 hover:bg-sand/[0.06] hover:text-sand"
                }`}
              >
                {t(item.key)}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-4 border-t border-pistachio/15 pt-4">
          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-sand/40">
              {t("nav.language")}
            </p>
            <div className="text-sand">
              <LanguageSwitcher />
            </div>
          </div>

          {user && (
            <div>
              <p className="truncate text-sm text-sand">{user.name}</p>
              {user.email && (
                <p className="truncate text-xs text-sand/50">{user.email}</p>
              )}
            </div>
          )}

          <a
            href={logoutUrl}
            className="block rounded-md border border-pistachio/25 px-3 py-2 text-center text-sm text-sand transition-colors hover:bg-sand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            {t("nav.logout")}
          </a>
        </div>
      </div>
    </div>
  );
}
