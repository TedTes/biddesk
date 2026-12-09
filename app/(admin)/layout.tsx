import type { Metadata } from "next";
import Link from "next/link";
import { UserMenu } from "@/lib/auth/ui";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="top">
        <Link href="/app" className="logo">
          Bid<span>Desk</span>
        </Link>
        <nav style={{ display: "flex", alignItems: "center" }}>
          <Link href="/app" className="newpack" title="New bid pack" aria-label="New bid pack">+</Link>
          <UserMenu />
        </nav>
      </header>
      {children}
    </>
  );
}
