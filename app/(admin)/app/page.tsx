import Link from "next/link";
import AppHeader from "@/components/AppHeader";
import PackRows from "@/components/PackRows";
import { todayToronto } from "@/lib/calendar";
import { hasApiKey } from "@/lib/extract";
import { byClosing } from "@/lib/status";
import { listPacks } from "@/lib/store";
import AnalyzeForm from "./AnalyzeForm";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const today = todayToronto();
  const all = await listPacks();
  // Closed packs move to the archive.
  const open = all.filter((p) => !p.closing_date || p.closing_date >= today).sort(byClosing);
  const closed = all.length - open.length;

  return (
    <>
      <AppHeader />
      <main className="page">
        <AnalyzeForm live={hasApiKey()} startOpen={all.length === 0} />
        <div className="listhead">
          <h1>Bid packs</h1>
          {open.length > 1 && <span className="mut small">Sorted by closing date</span>}
        </div>
        {open.length === 0 ? (
          <p className="mut">No open bid packs. Use “+ New bid pack” to build one from a tender.</p>
        ) : (
          <PackRows packs={open} today={today} />
        )}
        <p className="small mut archivelink">
          Closed bids move to <Link href="/app/archive">Archive</Link>
          {closed > 0 ? ` (${closed})` : ""}.
        </p>
      </main>
    </>
  );
}
