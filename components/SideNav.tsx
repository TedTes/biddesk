"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface NavData {
  soon: { id: string; title: string; days: number; urgent: boolean }[];
  /** Tenders matching the user's filters posted today. */
  newMatches: number;
}

const svg = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

const BidsIcon = (
  <svg {...svg}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h6" />
  </svg>
);
const FindIcon = (
  <svg {...svg}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);
const ArchiveIcon = (
  <svg {...svg}>
    <rect x="3" y="4" width="18" height="5" rx="1" />
    <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4" />
  </svg>
);

/**
 * Left menu: Find bids (badge = new matches today), My bids (with "+" for a new bid pack),
 * Archive, and the next deadlines.
 * In the icon rail only the icons show; labels stay as tooltips.
 */
export default function SideNav({ data }: { data: NavData }) {
  const path = usePathname();
  const onBids = path === "/app" || path.startsWith("/check/") || path.startsWith("/pack/");
  const onFind = path.startsWith("/app/find");
  const n = data.newMatches;

  return (
    <nav className="sidenav" aria-label="Main">
      <Link href="/app/find" title={n ? `Find bids: ${n} new today` : "Find bids"} className={onFind ? "on" : undefined} aria-current={onFind ? "page" : undefined}>
        {FindIcon}
        <span className="sl">Find bids</span>
        {n > 0 && (
          <>
            <span className="badge" aria-hidden="true">{n > 99 ? "99+" : n}</span>
            <span className="vh">, {n} new today</span>
          </>
        )}
      </Link>
      <div className="navrow">
        <Link href="/app" title="My bids" className={onBids ? "on" : undefined} aria-current={onBids ? "page" : undefined}>
          {BidsIcon}
          <span className="sl">My bids</span>
        </Link>
        <a href="/app#new" className="addbtn" title="New bid pack" aria-label="New bid pack">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </a>
      </div>
      <Link href="/app/archive" title="Archive" className={path.startsWith("/app/archive") ? "on" : undefined} aria-current={path.startsWith("/app/archive") ? "page" : undefined}>
        {ArchiveIcon}
        <span className="sl">Archive</span>
      </Link>

      {data.soon.length > 0 && (
        <div className="soonlist">
          <h3>Closing soon</h3>
          {data.soon.map((s) => (
            <Link key={s.id} href={`/pack/${s.id}`} title={s.title} className={path === `/pack/${s.id}` ? "on" : undefined} aria-current={path === `/pack/${s.id}` ? "page" : undefined}>
              <i className={`dot${s.urgent ? " urgent" : ""}`} aria-hidden="true" />
              <span className="st-t">{s.title}</span>
              <span className={`st-d${s.urgent ? " urgent" : ""}`}>{s.days}d</span>
            </Link>
          ))}
        </div>
      )}
    </nav>
  );
}
