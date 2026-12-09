"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/app", label: "Bids" },
  { href: "/app/archive", label: "Archive" },
];

/** Left menu. "Bids" is also active on a pack's final check page. */
export default function SideNav() {
  const path = usePathname();
  const active = (href: string) => (href === "/app" ? path === "/app" || path.startsWith("/check/") : path.startsWith(href));
  return (
    <nav className="sidenav" aria-label="Main">
      {ITEMS.map((i) => (
        <Link key={i.href} href={i.href} className={active(i.href) ? "on" : undefined} aria-current={active(i.href) ? "page" : undefined}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
