/**
 * Share-link tracking rules, kept free of storage so they can be tested.
 *
 * Each person a pack is sent to gets a named ref ("Acme Cleaning – Jane" → ?r=k7f3q). The
 * shared page reports a view from the browser (not on server render), so link scanners and
 * previewers that only fetch the HTML never count; those that do run scripts are dropped by
 * user agent. Signed-in BidDesk users are never counted.
 */

/** A ref: 5 lowercase letters or digits. */
export const REF = /^[a-z0-9]{5}$/;
/** A visitor id from the browser (random, kept in localStorage). */
export const VISITOR = /^[a-z0-9]{8,32}$/;
/** The same visitor opening the same link again within this window counts once. */
export const DEDUPE_MS = 60 * 60 * 1000;

const REF_CHARS = "abcdefghijkmnpqrstuvwxyz23456789"; // no 0/o, 1/l: easy to read aloud

export function newRef(rand: () => number = Math.random): string {
  let r = "";
  for (let i = 0; i < 5; i++) r += REF_CHARS[Math.floor(rand() * REF_CHARS.length)];
  return r;
}

/** "Acme Cleaning – Jane", trimmed to one line and 80 characters; null when empty. */
export function cleanLabel(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.replace(/\s+/g, " ").trim().slice(0, 80);
  return s || null;
}

/**
 * Crawlers, link previewers, mail security scanners and scripted clients. A browser opened by a
 * person has none of these in its user agent (in-app browsers such as LinkedIn's or Outlook's
 * still count); missing user agents are treated as bots too.
 */
const BOT =
  /bot\b|bot\/|crawl|spider|slurp|preview|headless|phantom|puppeteer|playwright|selenium|lighthouse|facebookexternalhit|embedly|quora link|whatsapp\/|telegram|slack-imgproxy|vkshare|w3c_validator|ms-office|msoffice|microsoft office|office365|safelinks|googleimageproxy|google-read-aloud|feedfetcher|yahoomailproxy|mimecast|proofpoint|barracuda|forcepoint|symantec|trendmicro|sophos|zscaler|fortiguard|python|curl|wget|httpclient|okhttp|axios|node-fetch|undici|go-http|java\/|libwww|scrapy|postman|insomnia/i;

export function isBot(ua: string | null | undefined): boolean {
  return !ua || ua.length < 20 || BOT.test(ua);
}

/** "Toronto, ON, CA" from Vercel's location headers (city arrives URL-encoded). */
export function place(v: { city?: string | null; region?: string | null; country?: string | null }): string {
  let city = v.city ?? "";
  try {
    city = decodeURIComponent(city);
  } catch {}
  return [city, v.region, v.country].filter(Boolean).join(", ");
}

export interface ShareView {
  ref: string | null;
  visitor: string;
  at: string;
  country: string | null;
  region: string | null;
  city: string | null;
}

export interface RefStats {
  /** null for views of the link without a ref (the plain share link, or a forwarded one). */
  ref: string | null;
  label: string;
  views: number;
  /** Distinct browsers. */
  people: number;
  last: string | null;
  lastPlace: string;
  created_at: string | null;
}

/** Views per ref, newest ref first; plain-link views (if any) last. */
export function statsByRef(refs: { ref: string; label: string; created_at: string }[], views: ShareView[]): RefStats[] {
  const of = (ref: string | null, label: string, created_at: string | null): RefStats => {
    const vs = views.filter((v) => v.ref === ref).sort((a, b) => (a.at < b.at ? 1 : -1));
    return {
      ref,
      label,
      views: vs.length,
      people: new Set(vs.map((v) => v.visitor)).size,
      last: vs[0]?.at ?? null,
      lastPlace: vs[0] ? place(vs[0]) : "",
      created_at,
    };
  };
  const out = [...refs].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).map((r) => of(r.ref, r.label, r.created_at));
  if (views.some((v) => v.ref === null)) out.push(of(null, "Plain link (no name)", null));
  return out;
}
