import AppShell from "@/components/AppShell";
import PackRows from "@/components/PackRows";
import { todayToronto } from "@/lib/calendar";
import { listPacks } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Archive() {
  const today = todayToronto();
  const closed = (await listPacks())
    .filter((p) => p.closing_date && p.closing_date < today)
    .sort((a, b) => (a.closing_date! < b.closing_date! ? 1 : -1));

  return (
    <AppShell>
      <main className="page">
        <div className="listhead">
          <h1>Closed bids</h1>
        </div>
        {closed.length === 0 ? <p className="mut">No closed bids yet. Bids move here after their closing date.</p> : <PackRows packs={closed} today={today} />}
      </main>
    </AppShell>
  );
}
