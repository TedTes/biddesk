import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import { SignUpView } from "@/lib/auth/ui";

export const metadata: Metadata = { title: "Create account · BidDesk", robots: { index: false } };

/** Who can finish sign-up is restricted by the auth provider (e.g. the Clerk allowlist). */
export default function SignUpPage() {
  return (
    <>
    <SiteHeader />
    <main className="band">
      <div className="wrap" style={{ display: "flex", justifyContent: "center" }}>
        <SignUpView />
      </div>
    </main>
    </>
  );
}
