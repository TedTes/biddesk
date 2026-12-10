import AppShell from "@/components/AppShell";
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

  return (
    <AppShell>
      <main className="page">
        <AnalyzeForm live={hasApiKey()} startOpen={all.length === 0} />
        <div className="listhead">
          <h1>My open bids</h1>
          {open.length > 1 && <span className="mut small">Sorted by closing date</span>}
        </div>
        {open.length === 0 ? (
          <p className="mut">
            No open bids. Pick a tender in Find bids, or use “+” next to My bids to build one from a link. Closed bids move to Archive.
          </p>
        ) : (
          <PackRows packs={open} today={today} />
        )}
      </main>
    </AppShell>
  );
}
