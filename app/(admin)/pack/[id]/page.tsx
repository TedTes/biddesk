import { notFound } from "next/navigation";
import AppShell from "@/components/AppShell";
import PackView from "@/components/PackView";
import { loadPackRecord } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function PackPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rec = await loadPackRecord(id);
  if (!rec) notFound();
  // The pack opens on the right; the sidebar stays on the left.
  return (
    <AppShell>
      <PackView pack={rec.pack} mode="admin" shareToken={rec.shareToken} />
    </AppShell>
  );
}
