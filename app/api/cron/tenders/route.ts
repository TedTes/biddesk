import { NextResponse } from "next/server";
import { todayToronto } from "@/lib/calendar";
import { verdictsFor } from "@/lib/relevance";
import { pruneViews } from "@/lib/shareStore";
import { closePastTenders, listAllPrefs, listOpenTenders, upsertTenders } from "@/lib/tenderStore";
import { csvToTenders, FEEDS, isCandidate } from "@/lib/tenders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Daily import (vercel.json cron): downloads today's CanadaBuys new-tender CSV, upserts by
 * solicitation number, closes tenders past their closing time, then checks today's new
 * tenders against every saved profile so the Find bids badge is ready in the morning. Also
 * deletes share-link views older than 12 months (the retention /privacy promises).
 * ?feed=open loads every open tender instead (a one-off backfill).
 * Vercel sends "Authorization: Bearer $CRON_SECRET"; anything else is refused.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const feed = new URL(req.url).searchParams.get("feed") === "open" ? "open" : "new";
  const t0 = Date.now();
  const res = await fetch(FEEDS[feed], { headers: { "user-agent": "Mozilla/5.0 (compatible; BidDesk/0.1; +tender-feed)" }, cache: "no-store" });
  if (!res.ok) return NextResponse.json({ error: `CanadaBuys returned ${res.status}` }, { status: 502 });

  const tenders = csvToTenders(await res.text());
  const upserted = await upsertTenders(tenders);
  const closed = await closePastTenders();

  let checked = 0;
  const fresh = await listOpenTenders({ postedOn: todayToronto() });
  for (const p of await listAllPrefs()) {
    if (p.keywords.length === 0) continue;
    const c = fresh.filter((t) => isCandidate(t, p));
    checked += c.length;
    await verdictsFor(p, c);
  }
  const pruned = await pruneViews().catch((e) => {
    console.error("prune share views", e);
    return -1;
  });
  return NextResponse.json({ feed, upserted, closed, checked, pruned, ms: Date.now() - t0 });
}
