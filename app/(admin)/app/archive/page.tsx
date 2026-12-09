import Link from "next/link";
import AppHeader from "@/components/AppHeader";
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
    <>
      <AppHeader />
      <main className="page">
        <div className="listhead">
          <h1>Archive</h1>
          <Link href="/app" className="mut small">← Open bid packs</Link>
        </div>
        {closed.length === 0 ? <p className="mut">No closed bid packs yet.</p> : <PackRows packs={closed} today={today} />}
      </main>
    </>
  );
}
