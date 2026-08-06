import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dukkanify — AI Store Builder",
  description:
    "Describe your shop in a sentence. Dukkanify's AI builds a live, editable Arabic-first storefront.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
