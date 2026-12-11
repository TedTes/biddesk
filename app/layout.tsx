import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { AuthProvider } from "@/lib/auth/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "BidDesk",
  description: "Turn a government tender into a bid pack: verdict, checklist, calendar and a final check.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <html lang="en">
        <head>
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;700&display=swap" />
        </head>
        <body>
          {children}
          <Analytics />
        </body>
      </html>
    </AuthProvider>
  );
}
