import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Create account · BidDesk", robots: { index: false } };

/** Only emails on the Clerk allowlist can finish sign-up. */
export default function SignUpPage() {
  return (
    <main className="band">
      <div className="wrap" style={{ display: "flex", justifyContent: "center" }}>
        <SignUp />
      </div>
    </main>
  );
}
