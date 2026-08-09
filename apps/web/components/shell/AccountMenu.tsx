"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { logoutUrl } from "@/lib/api";
import { useTranslation } from "@/components/i18n/LocaleProvider";

/**
 * Who you are, and the two things you do with that.
 *
 * Logout used to exist only on the dashboard, so the builder had no way to
 * sign out at all — and nowhere in the app told you which account you were
 * working in. Both belong to the shell rather than to a page.
 *
 * Deliberately three items. An account menu is where unowned features
 * accumulate; the test for adding a fourth is whether a merchant would go
 * looking for it here, and today nothing else passes.
 */
export function AccountMenu({ name, email }: { name: string; email?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      // Focus goes back where it came from, or the menu closes into nowhere and
      // a keyboard user restarts from the top of the document.
      trigger.current?.focus();
    }
    function onPointer(event: MouseEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  const initial = name.trim().charAt(0).toUpperCase() || "?";

  return (
    <div ref={container} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("nav.account")}
        className="flex items-center gap-2 rounded-md border border-pistachio/25 py-1 pe-2.5 ps-1.5 text-sm text-sand transition-colors hover:border-pistachio/50 hover:bg-sand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        <span
          aria-hidden
          className="grid h-6 w-6 place-items-center rounded-full bg-pistachio/25 text-xs font-semibold"
        >
          {initial}
        </span>
        <span className="hidden max-w-[10ch] truncate sm:inline">{name}</span>
        <span aria-hidden className="text-[10px] opacity-60">
          ▾
        </span>
      </button>

      {open && (
        // `end-0` rather than `right-0`: under RTL the menu has to hang off the
        // other edge, and a physical offset would push it off screen.
        <div
          role="menu"
          className="absolute end-0 z-40 mt-2 w-56 overflow-hidden rounded-md border border-pistachio/20 bg-oud shadow-xl shadow-black/40"
        >
          <div className="border-b border-pistachio/15 px-3 py-2.5">
            <p className="truncate text-sm text-sand">{name}</p>
            {email && <p className="truncate text-xs text-sand/50">{email}</p>}
          </div>
          <Link
            role="menuitem"
            href="/stores"
            onClick={() => setOpen(false)}
            className="block px-3 py-2 text-sm text-sand/80 transition-colors hover:bg-sand/10 hover:text-sand focus-visible:outline-none focus-visible:bg-sand/10"
          >
            {t("nav.myStores")}
          </Link>
          <a
            role="menuitem"
            href={logoutUrl}
            className="block border-t border-pistachio/15 px-3 py-2 text-sm text-sand/80 transition-colors hover:bg-sand/10 hover:text-sand focus-visible:outline-none focus-visible:bg-sand/10"
          >
            {t("nav.logout")}
          </a>
        </div>
      )}
    </div>
  );
}
