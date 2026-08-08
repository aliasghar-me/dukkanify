import type { Metadata } from "next";
import { BuilderClient } from "@/components/builder/BuilderClient";

export const metadata: Metadata = {
  title: "Builder · Dukkanify",
  // The builder is a private workspace, not a page to index.
  robots: { index: false, follow: false },
};

/**
 * `?storeId=` reopens an existing store for editing; without it the builder
 * starts empty, ready to generate a new one.
 */
export default async function BuilderPage({
  searchParams,
}: {
  searchParams: Promise<{ storeId?: string }>;
}) {
  const { storeId } = await searchParams;
  return <BuilderClient storeId={storeId} />;
}
