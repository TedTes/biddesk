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
}

/**
 * One row per tender: days left | title ("New" if posted today), buyer · region, why it fits |
 * "In My bids" when a pack exists.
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
      <span className="pr-days">
        <b className={r.soon ? "soon" : undefined}>{r.days === null ? "—" : `${r.days} day${r.days === 1 ? "" : "s"}`}</b>
        <span>{r.day ? `Closes ${r.day}` : "Date unclear"}</span>
      </span>
      <span className="pr-main">
        <b title={r.title}>
          {r.isNew && <span className="newtag">New</span>}
          {r.title}
        </b>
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

  return (
    <ul className="rows stagger">
      {rows.map((r) => (
        <li key={r.sol}>
          {r.packId ? (
            <Link href={`/pack/${r.packId}`} className={`prow${r.near ? " near" : ""}`}>{body(r)}</Link>
          ) : (
            <button
              type="button"
              className={`prow frow${busy === r.sol ? " building" : ""}${r.near ? " near" : ""}`}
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
