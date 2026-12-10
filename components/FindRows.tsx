"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export interface FindRow {
  sol: string;
  title: string;
  buyer: string;
  region: string;
  /** Why it fits the user's trade (from the relevance check), if checked. */
  reason: string | null;
  /** Borderline fit (listed only with "Show near matches"). */
  near: boolean;
  url: string;
  isNew: boolean;
  days: number | null;
  day: string | null;
  soon: boolean;
  /** Pack already built for this tender. */
  packId: string | null;
  /** Closing-date heading ("Closes Fri, Dec 11 · 1 day left"). Rows that carry one are listed
   *  under it, once per date, without their own days-left column. */
  group?: string;
  /** How many open tenders close that day, across all pages. */
  groupTotal?: number;
}

/**
 * One row per tender: a chip row (days left · closing date, "New" if posted today), then the
 * title, buyer · region and why it fits, full width | "In My bids" when a pack exists.
 * Under a closing-date heading the date chip is left out.
 * A tender with a pack opens it; otherwise the click builds the pack from the CanadaBuys notice
 * (about 2 minutes) and opens it, which also puts it in My bids.
 */
export default function FindRows({ rows, live }: { rows: FindRow[]; live: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ sol: string; msg: string } | null>(null);

  async function build(r: FindRow) {
    if (busy) return;
    setBusy(r.sol);
    setError(null);
    try {
      const fd = new FormData();
      fd.set("url", r.url);
      const res = await fetch("/api/analyze", { method: "POST", body: fd });
      const j = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !j.id) throw new Error(j.error || `Could not build the pack (${res.status})`);
      router.push(`/pack/${j.id}`);
    } catch (e) {
      setError({ sol: r.sol, msg: e instanceof Error ? e.message : String(e) });
      setBusy(null);
    }
  }

  const body = (r: FindRow) => (
    <>
      <span className="pr-main">
        {(!r.group || r.isNew) && (
          <span className="fr-meta">
            {!r.group && (
              <span className={`fr-when${r.soon ? " soon" : ""}`}>
                {r.days === null || !r.day ? "Closing date unclear" : `${r.days} day${r.days === 1 ? "" : "s"} left · ${r.day}`}
              </span>
            )}
            {r.isNew && <span className="newtag">New</span>}
          </span>
        )}
        <b title={r.title}>{r.title}</b>
        <span>{[r.buyer, r.region].filter(Boolean).join(" · ")}</span>
        {r.reason && <span className="fr-reason">{r.near ? "Near match: " : ""}{r.reason}</span>}
      </span>
      <span className="fr-tags">
        {busy === r.sol ? (
          <span className="pill check fr-busy">Building pack…</span>
        ) : r.packId ? (
          <span className="pill go">In My bids</span>
        ) : null}
      </span>
    </>
  );

  const grouped = rows.some((r) => r.group);

  return (
    <ul className={`rows stagger${grouped ? " grouped" : ""}`}>
      {rows.map((r, i) => (
        <li key={r.sol}>
          {r.group && r.group !== rows[i - 1]?.group && (
            <h2 className={`fgroup${r.soon ? " soon" : ""}`}>
              {r.group}
              {r.groupTotal ? <span className="mut">{r.groupTotal}</span> : null}
            </h2>
          )}
          {r.packId ? (
            <Link href={`/pack/${r.packId}`} className={`prow fr${r.near ? " near" : ""}`}>{body(r)}</Link>
          ) : (
            <button
              type="button"
              className={`prow fr frow${busy === r.sol ? " building" : ""}${r.near ? " near" : ""}`}
              onClick={() => build(r)}
              disabled={!live || (busy !== null && busy !== r.sol)}
              aria-busy={busy === r.sol}
              title={live ? "Build the bid pack (about 2 minutes) and add it to My bids" : "Add an ANTHROPIC_API_KEY to build packs"}
            >
              {body(r)}
            </button>
          )}
          {busy === r.sol && <p className="fr-note small mut" role="status">Reading the tender. This takes about 2 minutes; the pack opens when it is ready.</p>}
          {error?.sol === r.sol && <p className="err fr-note" role="alert">{error.msg}</p>}
        </li>
      ))}
    </ul>
  );
}
