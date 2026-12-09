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
        <Link href="/app" className="logo">
          Bid<span>Desk</span>
        </Link>
        <a className="btn newbtn" href="/app#new">+ New bid pack</a>
        <SideNav />
        <div className="side-foot">
          <UserMenu />
        </div>
      </aside>
      <div className="shell-main">{children}</div>
    </div>
  );
}
