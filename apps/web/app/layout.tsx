import type { Metadata, Viewport } from "next";
import {
  Bricolage_Grotesque,
  IBM_Plex_Mono,
  IBM_Plex_Sans_Arabic,
  Reem_Kufi,
} from "next/font/google";
import "./globals.css";
import { getUiLocale } from "@/lib/i18n/locale";
import { directionOf } from "@/lib/i18n/dictionaries";
import { LocaleProvider } from "@/components/i18n/LocaleProvider";

/**
 * The application shell's typography — four roles, chosen for a product whose
 * whole claim is that it writes shops in two directions.
 *
 * `Reem_Kufi` is the reason this set exists. A page that sells Arabic-first
 * storefronts and sets its own Arabic in a default UI face is arguing against
 * itself, so the Arabic display voice is a geometric Kufi: ceremonial, clearly
 * Gulf, and legible at display size. Bricolage Grotesque answers it in Latin
 * with irregular widths rather than the high-contrast serif every AI landing
 * page reaches for.
 *
 * `IBM_Plex_Sans_Arabic` carries body copy in both scripts from one family, so
 * a bilingual paragraph does not change texture halfway through, and Plex Mono
 * sets the prompt — the product's input is typed text, and it should look it.
 *
 * These are the *shell's* faces. A generated storefront picks its own two from
 * the contract's enum (see components/storefront/fonts.ts); the two systems are
 * deliberately separate, because the merchant's store is not our brand.
 */
const display = Bricolage_Grotesque({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
});

const kufi = Reem_Kufi({
  subsets: ["arabic", "latin"],
  display: "swap",
  variable: "--font-kufi",
});

const body = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600"],
  display: "swap",
  variable: "--font-body",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: {
    default: "Dukkanify — AI Store Builder",
    // Storefronts and inner pages set their own; this keeps the brand attached.
    template: "%s",
  },
  description:
    "Describe your shop in a sentence. Dukkanify's AI builds a live, editable Arabic-first storefront.",
  applicationName: "Dukkanify",
  openGraph: {
    title: "Dukkanify — AI Store Builder",
    description:
      "Describe your shop in a sentence. Dukkanify's AI builds a live, editable Arabic-first storefront.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Not `maximum-scale: 1`: blocking pinch-zoom is an accessibility failure,
  // and iOS Safari ignores it for text inputs anyway.
  themeColor: "#0C3A33",
};

/**
 * The shell's language, resolved per request from a cookie and defaulting to
 * English. It was hard-coded `lang="en" dir="ltr"`, which made an Arabic
 * interface impossible: `dir` has to be on the root for logical properties to
 * flip the whole layout, and it has to be there in the *first* HTML or the
 * page visibly reverses itself after hydration.
 *
 * A generated storefront still sets its own `lang` and `dir` on its own root
 * (see StoreRenderer), so an Arabic store renders right-to-left inside an
 * English dashboard, and an English store inside an Arabic one. The shell's
 * language and the merchant's are different questions.
 */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getUiLocale();

  return (
    <html
      lang={locale}
      dir={directionOf(locale)}
      className={`${display.variable} ${kufi.variable} ${body.variable} ${mono.variable}`}
    >
      <body className="font-sans antialiased">
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
