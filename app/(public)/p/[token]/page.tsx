import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PackView from "@/components/PackView";
import { loadPackByToken } from "@/lib/store";

export const dynamic = "force-dynamic";

// Shared packs hold client tender work: keep them out of search engines.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function SharedPackPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const pack = await loadPackByToken(token);
  if (!pack) notFound();
  return <PackView pack={pack} mode="public" shareToken={token} />;
}
