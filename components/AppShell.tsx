import { cookies } from "next/headers";
import Link from "next/link";
import { UserMenu } from "@/lib/auth/ui";
import { todayToronto } from "@/lib/calendar";
import { byClosing, closingInfo } from "@/lib/status";
import { listPacks } from "@/lib/store";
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
  const [packs, jar] = await Promise.all([listPacks(), cookies()]);
  const collapsed = jar.get(SIDEBAR_COOKIE)?.value === "collapsed";
  const savedW = Number(jar.get("sidebar_w")?.value);
  const sideW = savedW >= SIDE_MIN && savedW <= SIDE_MAX ? savedW : null;
  const today = todayToronto();

  const open = packs.filter((p) => !p.closing_date || p.closing_date >= today);
  const data: NavData = {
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
