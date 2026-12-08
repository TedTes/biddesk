import { notFound, redirect } from "next/navigation";
import PackView from "@/components/PackView";
import { loadPackRecord } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function PackPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === "sample") redirect("/sample");
  const rec = await loadPackRecord(id);
  if (!rec) notFound();
  return <PackView pack={rec.pack} mode="admin" shareToken={rec.shareToken} />;
}
