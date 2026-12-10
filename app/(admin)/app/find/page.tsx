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
import { inRegion, isBiddable, isCandidate, LONG_TERM_DAYS, normSol, regionLabel, torontoDate, type Prefs, type Tender } from "@/lib/tenders";

export const dynamic = "force-dynamic";

/** Most recent keyword candidates sent to the relevance check per visit. */
const MAX_CANDIDATES = 150;
/** Rows per page when browsing every open tender (no trade chosen yet). */
const PAGE_SIZE = 25;

/**
 * Find bids: open CanadaBuys tenders for the user's trade and provinces, newest first.
 * Keywords pick candidates; Claude then keeps the ones a business in that trade would really
 * bid on. A tender with a pack opens it; otherwise clicking builds one.
 * With no trade yet, every open tender is listed (closing soonest first, no relevance check),
 * so the page is never empty; the chips above suggest a trade to narrow it.
 */
export default async function FindBids({ searchParams }: { searchParams: Promise<{ near?: string; page?: string }> }) {
  const sp = await searchParams;
  const showNear = sp.near === "1";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const userId = await authServer.currentUserId();
  const saved = await getPrefs(userId);
  const prefs: Prefs = saved ? { keywords: saved.keywords, provinces: saved.provinces } : { keywords: [], provinces: [] };

  return (
    <AppShell>
      <main className="page">
        <ProfileChips prefs={prefs} version={saved?.version ?? 0} />
        {prefs.keywords.length === 0 ? (
          <Suspense key={`all-${prefs.provinces.join()}-${page}`} fallback={<p className="mut checking" role="status">Loading open tenders…</p>}>
            <AllList provinces={prefs.provinces} page={page} />
          </Suspense>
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

  const horizon = addDays(today, LONG_TERM_DAYS);
  const toRow = rowMaker(packs, today);
  const row = (t: Tender) => ({
    ...toRow(t),
    reason: verdicts.get(t.solicitation_number)?.reason ?? null,
    near: nearSet.has(t.solicitation_number),
  });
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

/** No trade yet: every biddable open tender (in the chosen provinces, if any), closing soonest first. */
async function AllList({ provinces, page }: { provinces: string[]; page: number }) {
  const today = todayToronto();
  const [tenders, packs] = await Promise.all([listOpenTenders(), listPacks(1000)]);
  const all = tenders
    .filter((t) => isBiddable(t) && inRegion(t, provinces))
    .sort((a, b) => (a.closing_at ?? "9999").localeCompare(b.closing_at ?? "9999"));
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const p = Math.min(page, pages);
  const from = (p - 1) * PAGE_SIZE;
  const rows = all.slice(from, from + PAGE_SIZE).map(rowMaker(packs, today));
  const href = (n: number) => (n === 1 ? "/app/find" : `/app/find?page=${n}`);

  return (
    <>
      <div className="listhead">
        <h1>
          {all.length} open federal {all.length === 1 ? "tender" : "tenders"}
          {provinces.length ? ` in ${provinces.join(", ")}` : ""}
        </h1>
        <span className="mut small">Closing soonest first</span>
      </div>
      {tenders.length === 0 ? (
        <p className="mut">No tenders loaded yet. The CanadaBuys feed is read every morning.</p>
      ) : rows.length === 0 ? (
        <p className="mut">Nothing open right now in these provinces.</p>
      ) : (
        <FindRows rows={rows} live={hasApiKey()} />
      )}
      {pages > 1 && (
        <nav className="pager" aria-label="Pages">
          {p > 1 ? <Link href={href(p - 1)} className="btn ghost">← Previous</Link> : <span />}
          <span className="mut small">
            {from + 1}–{from + rows.length} of {all.length}
          </span>
          {p < pages ? <Link href={href(p + 1)} className="btn ghost">Next →</Link> : <span />}
        </nav>
      )}
    </>
  );
}

/** A tender as a list row, linked to the user's pack for it when there is one. */
function rowMaker(packs: Awaited<ReturnType<typeof listPacks>>, today: string) {
  const bySol = new Map(packs.filter((x) => x.solicitation_number).map((x) => [normSol(x.solicitation_number), x.id]));
  const byUrl = new Map(packs.filter((x) => x.url).map((x) => [x.url!.toLowerCase().replace(/\/$/, ""), x.id]));
  return (t: Tender): FindRow => {
    const c = closingInfo(t.closing_at ? torontoDate(t.closing_at) : null, today);
    return {
      sol: t.solicitation_number,
      title: t.title,
      buyer: t.buyer,
      region: regionLabel(t),
      reason: null,
      near: false,
      url: t.notice_url,
      isNew: t.posted_at === today,
      days: c.days,
      day: c.day,
      soon: c.soon,
      packId: bySol.get(normSol(t.solicitation_number)) ?? byUrl.get(t.notice_url.toLowerCase()) ?? null,
    };
  };
}

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
