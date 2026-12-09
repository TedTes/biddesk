import type { Metadata } from "next";
import { SignInView } from "@/lib/auth/ui";

export const metadata: Metadata = { title: "Sign in · BidDesk", robots: { index: false } };

export default function SignInPage() {
  return (
    <main className="band">
      <div className="wrap" style={{ display: "flex", justifyContent: "center" }}>
        <SignInView />
      </div>
    </main>
  );
}
