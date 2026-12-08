import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sign in · BidDesk", robots: { index: false } };

export default function SignInPage() {
  return (
    <main className="band">
      <div className="wrap" style={{ display: "flex", justifyContent: "center" }}>
        <SignIn />
      </div>
    </main>
  );
}
