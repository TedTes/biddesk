import Link from "next/link";
import { UserMenu } from "@/lib/auth/ui";
import SideNav from "./SideNav";

/**
 * App frame: a left sidebar (logo, "+ New bid pack", menu, account at the bottom) and the page.
 * "+ New bid pack" opens the panel on /app (via #new) from any page.
 */
export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <aside className="side">
        <Link href="/app" className="logo" aria-label="BidDesk">
          <span className="logo-full">Bid<span>Desk</span></span>
          <span className="logo-mark" aria-hidden="true">B<span>D</span></span>
        </Link>
        <a className="btn newbtn" href="/app#new" title="New bid pack">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          <span className="sl">New bid pack</span>
        </a>
        <SideNav />
        <div className="side-foot">
          <UserMenu />
        </div>
      </aside>
      <div className="shell-main">{children}</div>
    </div>
  );
}
