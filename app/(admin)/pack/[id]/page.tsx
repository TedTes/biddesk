import { notFound } from "next/navigation";
import AppShell from "@/components/AppShell";
import PackView from "@/components/PackView";
import ShareLinks from "@/components/ShareLinks";
import { listRefs, listViews } from "@/lib/shareStore";
import { statsByRef } from "@/lib/shareViews";
import { loadPackRecord } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function PackPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rec = await loadPackRecord(id);
  if (!rec) notFound();
  const token = rec.shareToken;
  const stats = token ? await Promise.all([listRefs(token), listViews(token)]).then(([r, v]) => statsByRef(r, v)).catch(() => []) : [];
  // The pack opens on the right; the sidebar stays on the left.
  return (
    <AppShell>
      <PackView
        pack={rec.pack}
        mode="admin"
        shareToken={token}
        ownerPanel={token ? <ShareLinks packId={id} token={token} stats={stats} /> : null}
      />
    </AppShell>
  );
}
