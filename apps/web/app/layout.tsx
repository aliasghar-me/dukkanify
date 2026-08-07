import type { Metadata, Viewport } from "next";
import "./globals.css";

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
  themeColor: "#14110F",
};

/**
 * `lang="en"` is the *application shell's* language — the dashboard, builder
 * chrome and marketing copy. A generated storefront sets its own `lang` and
 * `dir` on its root element (see StoreRenderer), so an Arabic store renders
 * right-to-left inside this left-to-right shell without either fighting.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
