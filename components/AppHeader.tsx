import Link from "next/link";
import { UserMenu } from "@/lib/auth/ui";

/** Sticky app header. "+ New bid pack" opens the panel on /app (via #new) from any page. */
export default function AppHeader() {
  return (
    <header className="apphead">
      <div className="hwrap">
        <Link href="/app" className="logo">
          Bid<span>Desk</span>
        </Link>
        <div className="hright">
          <a className="btn" href="/app#new">+ New bid pack</a>
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
