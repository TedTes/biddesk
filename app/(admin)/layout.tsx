import type { Metadata } from "next";
import Link from "next/link";
import { UserMenu } from "@/lib/auth/ui";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="top">
        <div className="brand">
          <Link href="/app" className="logo">
            Bid<span>Desk</span>
          </Link>
          <Link href="/app#new" className="newpack" title="New bid pack" aria-label="New bid pack">
            +
          </Link>
        </div>
        <UserMenu />
      </header>
      {children}
    </>
  );
}
