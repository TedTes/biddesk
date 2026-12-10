import { cookies } from "next/headers";
import Link from "next/link";
import { UserMenu } from "@/lib/auth/ui";
import { todayToronto } from "@/lib/calendar";
import { byClosing, closingInfo, packStatus } from "@/lib/status";
import { listPacks } from "@/lib/store";
import SideNav, { type NavData } from "./SideNav";
import SideResizer, { SIDE_MAX, SIDE_MIN } from "./SideResizer";
import SideToggle from "./SideToggle";

export const SIDEBAR_COOKIE = "sidebar";

/**
 * App frame: a left sidebar (logo, "+ New bid pack", menu with live counts, closing soon,
 * account at the bottom) and the page. The sidebar can collapse to an icon rail; the choice
 * is kept in a cookie so the page renders collapsed with no flash.
 */
export default async function AppShell({ children }: { children: React.ReactNode }) {
  const [packs, jar] = await Promise.all([listPacks(), cookies()]);
  const collapsed = jar.get(SIDEBAR_COOKIE)?.value === "collapsed";
  const savedW = Number(jar.get("sidebar_w")?.value);
  const sideW = savedW >= SIDE_MIN && savedW <= SIDE_MAX ? savedW : null;
  const today = todayToronto();

  const open = packs.filter((p) => !p.closing_date || p.closing_date >= today);
  const kinds = open.map((p) => packStatus(p.risks).kind);
  const data: NavData = {
    open: open.length,
    go: kinds.filter((k) => k === "go").length,
    check: kinds.filter((k) => k === "check").length,
    no: kinds.filter((k) => k === "no").length,
    archive: packs.length - open.length,
    soon: open
      .filter((p) => p.closing_date)
      .sort(byClosing)
      .slice(0, 3)
      .map((p) => {
        const c = closingInfo(p.closing_date, today);
        return { id: p.id, title: p.title, days: c.days ?? 0, urgent: c.soon };
      }),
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
        <a className="btn newbtn" href="/app#new" title="New bid pack">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          <span className="sl">New</span>
        </a>
        <SideNav data={data} />
        <div className="side-foot">
          <UserMenu />
        </div>
        <SideResizer />
      </aside>
      <div className="shell-main">{children}</div>
    </div>
  );
}
