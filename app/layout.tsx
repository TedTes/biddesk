import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "BidDesk",
  description: "Turn a government tender into a bid pack: verdict, checklist, calendar and a final check.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;700&display=swap" />
      </head>
      <body>
        <header className="top">
          <Link href="/" className="logo">
            Bid<span>Desk</span>
          </Link>
          <nav>
            <Link href="/">New analysis</Link>
            <Link href="/pack/sample">Sample pack</Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
