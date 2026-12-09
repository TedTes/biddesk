"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const svg = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

const ITEMS = [
  {
    href: "/app",
    label: "Bids",
    icon: (
      <svg {...svg}>
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
        <path d="M14 3v5h5M9 13h6M9 17h6" />
      </svg>
    ),
  },
  {
    href: "/app/archive",
    label: "Archive",
    icon: (
      <svg {...svg}>
        <rect x="3" y="4" width="18" height="5" rx="1" />
        <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4" />
      </svg>
    ),
  },
];

/** Left menu. On small screens only the icons show; the label stays as a tooltip and for screen readers. */
export default function SideNav() {
  const path = usePathname();
  const active = (href: string) => (href === "/app" ? path === "/app" || path.startsWith("/check/") : path.startsWith(href));
  return (
    <nav className="sidenav" aria-label="Main">
      {ITEMS.map((i) => (
        <Link key={i.href} href={i.href} title={i.label} className={active(i.href) ? "on" : undefined} aria-current={active(i.href) ? "page" : undefined}>
          {i.icon}
          <span className="sl">{i.label}</span>
        </Link>
      ))}
    </nav>
  );
}
