import Link from "next/link";
import { hasApiKey } from "@/lib/extract";
import { listPacks } from "@/lib/store";
import AnalyzeForm from "./AnalyzeForm";

export const dynamic = "force-dynamic";

export default async function Home() {
  const packs = await listPacks();
  const live = hasApiKey();

  return (
    <main>
      <section className="band">
        <div className="wrap">
          <h1>Turn a tender into a bid pack</h1>
          <p className="mut" style={{ maxWidth: 720, margin: "10px 0 24px" }}>
            Paste a CanadaBuys link or upload the solicitation PDFs. You get a verdict, the requirement checklist with sources, a
            calendar to closing, and a final check of your bid files.
          </p>
          <AnalyzeForm live={live} />
        </div>
      </section>

      <section className="band alt">
        <div className="wrap">
          <h2>Recent packs</h2>
          <div className="list">
            {packs.map((p) => (
              <Link key={p.id} href={`/pack/${p.id}`}>
                <span>{p.tender.title}</span>
                <span className="mut small">{p.tender.closing_date ? `Closes ${p.tender.closing_date}` : p.tender.buyer}</span>
              </Link>
            ))}
            <Link href="/pack/sample">
              <span>Sample pack: first aid training</span>
              <span className="mut small">No key needed</span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
