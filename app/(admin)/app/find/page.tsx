import Link from "next/link";
import { Suspense } from "react";
import AppShell from "@/components/AppShell";
import FindRows, { type FindRow } from "@/components/FindRows";
import ProfileChips from "@/components/ProfileChips";
import { authServer } from "@/lib/auth/server";
import { todayToronto } from "@/lib/calendar";
import { hasApiKey } from "@/lib/extract";
import { profileKey, verdictsFor } from "@/lib/relevance";
import { closingInfo } from "@/lib/status";
import { listPacks } from "@/lib/store";
import { getPrefs, listOpenTenders } from "@/lib/tenderStore";
import { isCandidate, LONG_TERM_DAYS, normSol, regionLabel, torontoDate, type Prefs, type Tender } from "@/lib/tenders";

export const dynamic = "force-dynamic";

/** Most recent keyword candidates sent to the relevance check per visit. */
const MAX_CANDIDATES = 150;

/**
 * Find bids: open CanadaBuys tenders for the user's trade and provinces, newest first.
 * Keywords pick candidates; Claude then keeps the ones a business in that trade would really
 * bid on. A tender with a pack opens it; otherwise clicking builds one.
 */
export default async function FindBids({ searchParams }: { searchParams: Promise<{ near?: string }> }) {
  const showNear = (await searchParams).near === "1";
  const userId = await authServer.currentUserId();
  const saved = await getPrefs(userId);
  const prefs: Prefs = saved ? { keywords: saved.keywords, provinces: saved.provinces } : { keywords: [], provinces: [] };

  return (
    <AppShell>
      <main className="page">
        <ProfileChips prefs={prefs} version={saved?.version ?? 0} />
        {prefs.keywords.length === 0 ? (
          <p className="mut findempty">Add what you do (for example “first aid”, “snow removal”) and the provinces you work in. Matching tenders show up here.</p>
        ) : (
          <Suspense key={profileKey(prefs)} fallback={<p className="mut checking" role="status">Checking open tenders against your trade…</p>}>
            <FindList prefs={prefs} showNear={showNear} />
          </Suspense>
        )}
      </main>
    </AppShell>
  );
}

async function FindList({ prefs, showNear }: { prefs: Prefs; showNear: boolean }) {
  const today = todayToronto();
  const [tenders, packs] = await Promise.all([listOpenTenders(), listPacks(1000)]);
  const candidates = tenders.filter((t) => isCandidate(t, prefs)).slice(0, MAX_CANDIDATES);
  const { verdicts, failed } = await verdictsFor(prefs, candidates);
  // Unchecked (the check failed) stay visible, without a reason; checked ones must be relevant.
  const hits = candidates.filter((t) => verdicts.get(t.solicitation_number)?.relevant ?? failed);
  // Borderline ones, listed (and tagged) only when asked for.
  const nearHits = candidates.filter((t) => verdicts.get(t.solicitation_number)?.near);
  const nearSet = new Set(nearHits.map((t) => t.solicitation_number));
  const shown = showNear ? candidates.filter((t) => hits.includes(t) || nearSet.has(t.solicitation_number)) : hits;

  const bySol = new Map(packs.filter((x) => x.solicitation_number).map((x) => [normSol(x.solicitation_number), x.id]));
  const byUrl = new Map(packs.filter((x) => x.url).map((x) => [x.url!.toLowerCase().replace(/\/$/, ""), x.id]));
  const horizon = addDays(today, LONG_TERM_DAYS);

  const row = (t: Tender): FindRow => {
    const close = t.closing_at ? torontoDate(t.closing_at) : null;
    const c = closingInfo(close, today);
    return {
      sol: t.solicitation_number,
      title: t.title,
      buyer: t.buyer,
      region: regionLabel(t),
      reason: verdicts.get(t.solicitation_number)?.reason ?? null,
      near: nearSet.has(t.solicitation_number),
      url: t.notice_url,
      isNew: t.posted_at === today,
      days: c.days,
      day: c.day,
      soon: c.soon,
      packId: bySol.get(normSol(t.solicitation_number)) ?? byUrl.get(t.notice_url.toLowerCase()) ?? null,
    };
  };
  const isLong = (t: Tender) => !!t.closing_at && torontoDate(t.closing_at) > horizon;
  const soon = shown.filter((t) => !isLong(t)).map(row);
  const long = shown.filter(isLong).map(row);
  const fits = soon.filter((r) => !r.near).length;
  const nearCount = nearHits.filter((t) => !isLong(t)).length;
  const newToday = soon.filter((r) => r.isNew && !r.near).length;
  const live = hasApiKey();

  return (
    <>
      <div className="listhead">
        <h1>
          {fits} open {fits === 1 ? "tender" : "tenders"} for you
          {nearCount > 0 && (
            <Link href={showNear ? "/app/find" : "/app/find?near=1"} className="neartoggle" scroll={false}>
              {showNear ? "Hide near matches" : `Show near matches (${nearCount})`}
            </Link>
          )}
        </h1>
        <span className="mut small">{newToday > 0 ? `${newToday} new today · ` : ""}Newest first</span>
      </div>
      {failed && <p className="note">Some tenders could not be checked against your trade right now, so they are shown without a reason.</p>}
      {tenders.length === 0 ? (
        <p className="mut">No tenders loaded yet. The CanadaBuys feed is read every morning.</p>
      ) : soon.length === 0 ? (
        <p className="mut">
          Nothing open right now fits your trade and provinces.{" "}
          {nearCount > 0 && !showNear ? "Try the near matches, another keyword or another province." : "Try another keyword or add a province."}
        </p>
      ) : (
        <FindRows rows={soon} live={live} />
      )}
      {long.length > 0 && (
        <details className="more longterm">
          <summary className="btn ghost">Show long-term standing offers ({long.length})</summary>
          <p className="small mut">These close more than {LONG_TERM_DAYS} days from now.</p>
          <FindRows rows={long} live={live} />
        </details>
      )}
    </>
  );
}

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
