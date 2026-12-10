import Link from "next/link";
import type { PackSummary } from "@/lib/store";
import { closingInfo, packStatus } from "@/lib/status";

/** One row per pack: days left | title and buyer | status pill. The whole row links to the pack. */
export default function PackRows({ packs, today }: { packs: PackSummary[]; today: string }) {
  return (
    <ul className="rows stagger">
      {packs.map((p) => {
        const c = closingInfo(p.closing_date, today);
        const s = packStatus(p.risks);
        return (
          <li key={p.id}>
            <Link href={`/pack/${p.id}`} className="prow">
              <span className="pr-days">
                <b className={c.soon ? "soon" : undefined}>
                  {c.closed ? "Closed" : c.days === null ? "—" : `${c.days} day${c.days === 1 ? "" : "s"}`}
                </b>
                <span>{c.day ? `${c.closed ? "Closed" : "Closes"} ${c.day}` : "Date unclear"}</span>
              </span>
              <span className="pr-main">
                <b>{p.title}</b>
                <span>{[p.buyer, p.solicitation_number].filter(Boolean).join(" · ")}</span>
              </span>
              <span className={`pill ${s.kind}`}>{s.text}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
