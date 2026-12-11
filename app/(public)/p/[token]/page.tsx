import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import PackView from "@/components/PackView";
import ViewBeacon from "@/components/ViewBeacon";
import { AUTH_ROUTES } from "@/lib/auth/policy";
import { authServer } from "@/lib/auth/server";
import { loadPackByToken } from "@/lib/store";

export const dynamic = "force-dynamic";

// Shared packs hold client tender work: keep them out of search engines.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function SharedPackPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const pack = await loadPackByToken(token);
  if (!pack) notFound();
  // BidDesk users (packs have no owner field; every signed-in user is on the team) don't need the pitch.
  const signedIn = Boolean(await authServer.currentUserId());
  return (
    <>
      <PackView pack={pack} mode="public" shareToken={token} />
      <footer className="sharefoot">
        <Link href="/privacy">Privacy</Link>
      </footer>
      {!signedIn && <ViewBeacon token={token} />}
      {!signedIn && (
        <aside className="promobar" aria-label="About BidDesk">
          <p>Get a pack like this for any government bid</p>
          <Link href={AUTH_ROUTES.signUp} className="btn">Try BidDesk</Link>
        </aside>
      )}
    </>
  );
}
