import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Privacy · BidDesk",
  description: "What BidDesk collects, why, who processes it, how long it is kept and how to have it deleted.",
};

const CONTACT = "hello@getbiddesk.ca";

/** Plain-English privacy policy. Keep it in step with what the app actually stores. */
export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="legal">
        <h1>Privacy</h1>
        <p className="mut">Last updated December 10, 2026</p>

        <p>
          BidDesk turns government tenders into bid packs for small businesses. This page explains what we collect, why, who helps us run
          the service, how long we keep things and how to have them deleted. Questions go to Tedros, our privacy contact, at{" "}
          <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
        </p>

        <h2>What we collect</h2>
        <ul>
          <li>
            <b>Your account.</b> Your name, email address and sign-in details, handled by Clerk when you sign up or sign in.
          </li>
          <li>
            <b>Tenders you add.</b> The tender links and files you give us. We read the files to build your bid pack, then keep the pack and
            the file names. We do not keep the files themselves.
          </li>
          <li>
            <b>Your Find bids settings.</b> The trades and provinces you enter, and which public tenders we matched to them.
          </li>
          <li>
            <b>Share links.</b> When you make a named link for someone (for example &ldquo;Acme Cleaning – Jane&rdquo;), we keep that name.
            When someone opens a shared pack and is not signed in to BidDesk, we record the time, the browser type, the approximate location
            (country, province or state, and city, worked out by our host from the connection) and a random ID kept in that browser so
            repeat visits count once. We do not store IP addresses.
          </li>
          <li>
            <b>Site statistics.</b> Vercel Web Analytics counts page visits in aggregate (pages, countries, device types). It does not use
            cookies and does not identify you.
          </li>
          <li>
            <b>Cookies.</b> Only the ones needed to keep you signed in.
          </li>
        </ul>

        <h2>Why we use it</h2>
        <ul>
          <li>To run your account and show your bid packs, Find bids matches and share links.</li>
          <li>To tell the person who shared a pack whether and when it was opened.</li>
          <li>To keep the service secure, fix problems and see which features are used.</li>
          <li>To answer you when you write to us.</li>
        </ul>
        <p>We do not sell your information or use it for advertising.</p>

        <h2>Who processes it for us</h2>
        <ul>
          <li>
            <b>Clerk</b> for sign-in and accounts.
          </li>
          <li>
            <b>Vercel</b> to host the site and count visits.
          </li>
          <li>
            <b>Neon</b> for our database.
          </li>
          <li>
            <b>Anthropic</b> (Claude) to read tenders and build bid packs, and to check which tenders fit your trade. Anthropic does not use
            this data to train its models.
          </li>
        </ul>
        <p>
          These companies process data for us under their own security and privacy terms. They store it in the United States, so it may be
          accessed there under US law.
        </p>

        <h2>How long we keep it</h2>
        <ul>
          <li>Your account, packs, settings and share links: while your account is open, or until you ask us to delete them.</li>
          <li>Share-link views: 12 months, then deleted automatically.</li>
          <li>Site statistics: kept by Vercel for up to 30 days.</li>
        </ul>

        <h2>Your choices</h2>
        <p>
          You can ask us to show you what we hold about you, correct it, or delete your account and everything in it. If someone shared a
          pack with you and you want your views removed, write to us with the link. Email{" "}
          <a href={`mailto:${CONTACT}`}>{CONTACT}</a> and we will reply within 30 days. If you are not satisfied, you can contact the Office
          of the Privacy Commissioner of Canada.
        </p>

        <h2>Changes</h2>
        <p>If we change this page in a way that matters, we will update the date at the top.</p>

        <p className="small mut">BidDesk, Toronto, Ontario</p>
      </main>
    </>
  );
}
