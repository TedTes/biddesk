"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

export interface NavData {
  open: number;
  go: number;
  check: number;
  no: number;
  archive: number;
  soon: { id: string; title: string; days: number; urgent: boolean }[];
}

const svg = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

const BidsIcon = (
  <svg {...svg}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h6" />
  </svg>
);
const ArchiveIcon = (
  <svg {...svg}>
    <rect x="3" y="4" width="18" height="5" rx="1" />
    <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4" />
  </svg>
);

const GROUPS = [
  { key: "go", label: "Go" },
  { key: "check", label: "To check" },
  { key: "no", label: "Not eligible" },
] as const;

/**
 * Left menu with live counts: Bids (split by status, which filters the list), Archive,
 * and the next deadlines. In the icon rail only the icons show; labels stay as tooltips.
 */
export default function SideNav({ data }: { data: NavData }) {
  const path = usePathname();
  const status = useSearchParams().get("status");
  const onBids = path === "/app" || path.startsWith("/check/") || path.startsWith("/pack/");

  return (
    <nav className="sidenav" aria-label="Main">
      <Link href="/app" title="Bids" className={onBids ? "on" : undefined} aria-current={onBids && !status ? "page" : undefined}>
        {BidsIcon}
        <span className="sl">Bids</span>
        <span className="cnt-b">{data.open}</span>
      </Link>
      <div className="subnav">
        {GROUPS.map((g) => {
          const on = path === "/app" && status === g.key;
          return (
            <Link key={g.key} href={on ? "/app" : `/app?status=${g.key}`} className={`${on ? "on" : ""}${data[g.key] === 0 ? " zero" : ""}`} aria-current={on ? "page" : undefined}>
              <i className={`dot ${g.key}`} aria-hidden="true" />
              <span>{g.label}</span>
              <span className="cnt-b">{data[g.key]}</span>
            </Link>
          );
        })}
      </div>
      <Link href="/app/archive" title="Archive" className={path.startsWith("/app/archive") ? "on" : undefined} aria-current={path.startsWith("/app/archive") ? "page" : undefined}>
        {ArchiveIcon}
        <span className="sl">Archive</span>
        <span className="cnt-b">{data.archive}</span>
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
