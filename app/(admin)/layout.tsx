import { UserButton } from "@clerk/nextjs";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="top">
        <Link href="/app" className="logo">
          Bid<span>Desk</span>
        </Link>
        <nav style={{ display: "flex", alignItems: "center" }}>
          <Link href="/app">New analysis</Link>
          <Link href="/sample">Sample pack</Link>
          <UserButton />
        </nav>
      </header>
      {children}
    </>
  );
}
