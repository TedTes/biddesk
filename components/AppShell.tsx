import { cookies } from "next/headers";
import Link from "next/link";
import { authServer } from "@/lib/auth/server";
import { UserMenu } from "@/lib/auth/ui";
import { todayToronto } from "@/lib/calendar";
import { byClosing, closingInfo } from "@/lib/status";
import { listPacks } from "@/lib/store";
import { profileKey } from "@/lib/relevance";
import { getPrefs, getVerdicts, listOpenTenders } from "@/lib/tenderStore";
import { isCandidate, normSol } from "@/lib/tenders";
import SideNav, { type NavData } from "./SideNav";
import SideResizer, { SIDE_MAX, SIDE_MIN } from "./SideResizer";
import SideToggle from "./SideToggle";

export const SIDEBAR_COOKIE = "sidebar";

/**
 * App frame: a left sidebar (logo, menu with "+" for a new bid pack, closing soon,
 * account at the bottom) and the page. The sidebar can collapse to an icon rail; the choice
 * is kept in a cookie so the page renders collapsed with no flash.
 */
export default async function AppShell({ children }: { children: React.ReactNode }) {
  const today = todayToronto();
  const [packs, jar, newCount] = await Promise.all([listPacks(), cookies(), newMatchesToday(today)]);
  const collapsed = jar.get(SIDEBAR_COOKIE)?.value === "collapsed";
  const savedW = Number(jar.get("sidebar_w")?.value);
  const sideW = savedW >= SIDE_MIN && savedW <= SIDE_MAX ? savedW : null;
  // One entry per tender: packs rebuilt for the same solicitation count once (the newest wins).
  const seen = new Set<string>();
  const open = packs.filter((p) => {
    if (p.closing_date && p.closing_date < today) return false;
    const k = normSol(p.solicitation_number) || p.url || p.id;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const data: NavData = {
    soon: open
      .filter((p) => p.closing_date)
      .sort(byClosing)
      .slice(0, 3)
      .map((p) => {
        const c = closingInfo(p.closing_date, today);
        return { id: p.id, title: p.title, days: c.days ?? 0, urgent: c.soon };
      }),
    newMatches: newCount,
  };

  return (
    <div className={`shell${collapsed ? " collapsed" : ""}`} style={sideW ? ({ "--side-w": `${sideW}px` } as React.CSSProperties) : undefined}>
      <aside className="side">
        <div className="side-top">
          <Link href="/app" className="logo" aria-label="BidDesk">
            <span className="logo-full">Bid<span>Desk</span></span>
            <span className="logo-mark" aria-hidden="true">B<span>D</span></span>
          </Link>
          <SideToggle collapsed={collapsed} />
        </div>
        <SideNav data={data} />
        <div className="side-foot">
          <UserMenu />
          <Link href="/privacy" className="side-legal">Privacy</Link>
        </div>
        <SideResizer />
      </aside>
      <div className="shell-main">{children}</div>
    </div>
  );
}

/**
 * Badge count for Find bids: tenders posted today that the relevance check already found
 * relevant (the morning import checks them; this never calls Claude). A tender feed problem
 * must never break the app frame.
 */
async function newMatchesToday(today: string): Promise<number> {
  try {
    const [prefs, fresh] = await Promise.all([authServer.currentUserId().then(getPrefs), listOpenTenders({ postedOn: today })]);
    if (!prefs?.keywords.length) return 0;
    const c = fresh.filter((t) => isCandidate(t, prefs));
    const v = await getVerdicts(profileKey(prefs), c.map((t) => t.solicitation_number));
    return [...v.values()].filter((x) => x.relevant).length;
  } catch {
    return 0;
  }
}
