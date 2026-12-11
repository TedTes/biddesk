import Link from "next/link";
import type { PackSummary } from "@/lib/store";
import { closingInfo, packStatus } from "@/lib/status";

/** One row per pack, laid out like Find bids: date chip, title and buyer | status pill. The whole row links to the pack. */
export default function PackRows({ packs, today }: { packs: PackSummary[]; today: string }) {
  return (
    <ul className="rows stagger">
      {packs.map((p) => {
        const c = closingInfo(p.closing_date, today);
        const s = packStatus(p.risks);
        return (
          <li key={p.id}>
            <Link href={`/pack/${p.id}`} className="prow fr">
              <span className="pr-main">
                <span className="fr-meta">
                  <span className={`fr-when${c.soon ? " soon" : ""}`}>
                    {c.closed
                      ? `Closed · ${c.day}`
                      : c.days === null || !c.day
                        ? "Closing date unclear"
                        : `${c.days} day${c.days === 1 ? "" : "s"} left · ${c.day}`}
                  </span>
                </span>
                <b>{p.title}</b>
                <span>{[p.buyer, p.solicitation_number].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="fr-tags">
                <span className={`pill ${s.kind}`}>{s.text}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
