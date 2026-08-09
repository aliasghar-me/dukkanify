import type { TranslationKey } from "@/lib/i18n/dictionaries";

export interface NavItem {
  readonly href: string;
  readonly key: TranslationKey;
}

/**
 * The authenticated navigation, defined once.
 *
 * It was defined nowhere: the dashboard had its own header and the builder had
 * another, so "where are my stores?" had no answer that survived a page
 * change. One list, rendered by the desktop bar and the mobile panel alike, is
 * what makes the active state meaningful — two copies would drift and the
 * highlight would start lying.
 */
export const APP_NAV: readonly NavItem[] = [
  { href: "/dashboard", key: "nav.dashboard" },
  { href: "/stores", key: "nav.myStores" },
  { href: "/builder", key: "nav.createStore" },
];
