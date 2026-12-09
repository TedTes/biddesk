import Link from "next/link";
import { businessDaysBetween, label, todayToronto } from "@/lib/calendar";
import { hasApiKey } from "@/lib/extract";
import { listPacks } from "@/lib/store";
import AnalyzeForm from "./AnalyzeForm";

export const dynamic = "force-dynamic";

function closing(iso: string | null, today: string): { text: string; urgent: boolean } {
  if (!iso) return { text: "Closing date unclear", urgent: false };
  const l = label(iso);
  if (iso < today) return { text: `Closed ${l.day}`, urgent: false };
  const days = businessDaysBetween(today, iso);
  return { text: `Closes ${l.day} · ${days} business day${days === 1 ? "" : "s"} left`, urgent: days <= 5 };
}

export default async function Home() {
  const packs = await listPacks();
  const live = hasApiKey();
  const today = todayToronto();

  return (
    <main>
      <section className="band" id="new">
        <div className="wrap">
          <h1 className="apph">New bid pack</h1>
          <p className="mut appsub">Paste a CanadaBuys tender link. You get the verdict, every requirement and your deadlines.</p>
          <AnalyzeForm live={live} />
        </div>
      </section>

      <section className="band alt">
        <div className="wrap">
          <h2>Bid packs</h2>
          {packs.length === 0 ? (
            <p className="mut">Bid packs you build will appear here.</p>
          ) : (
            <div className="packs">
              {packs.map((p) => {
                const c = closing(p.closing_date, today);
                return (
                  <Link key={p.id} href={`/pack/${p.id}`} className="packcard">
                    <span className="pc-buyer">{p.buyer}</span>
                    <b className="pc-title">{p.title}</b>
                    <span className={`pc-close${c.urgent ? " urgent" : ""}`}>{c.text}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
