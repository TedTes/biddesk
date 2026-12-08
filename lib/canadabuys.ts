/**
 * Fetches a CanadaBuys tender notice and the solicitation documents attached to it.
 * CanadaBuys documents are public and free; no login is needed.
 */
const UA = "Mozilla/5.0 (compatible; BidDesk/0.1; +tender-analysis)";

export interface FetchedDoc {
  name: string;
  url: string;
  data: Uint8Array;
}

export function isCanadaBuysNotice(url: string): boolean {
  try {
    const u = new URL(url);
    return u.hostname.endsWith("canadabuys.canada.ca") && u.pathname.includes("/tender-notice/");
  } catch {
    return false;
  }
}

/** Pulls document links (PDF) out of a notice page's HTML. Exported for tests. */
export function findDocumentLinks(html: string, base = "https://canadabuys.canada.ca"): { name: string; url: string }[] {
  const re = /href="((?:https:\/\/canadabuys\.canada\.ca)?\/sites\/default\/files\/[^"]+?\.pdf)"[^>]*>([^<]*)</gi;
  const seen = new Set<string>();
  const out: { name: string; url: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const url = m[1].startsWith("http") ? m[1] : base + m[1];
    if (seen.has(url)) continue;
    seen.add(url);
    const label = m[2].trim() || decodeURIComponent(url.split("/").pop() || "document.pdf");
    out.push({ name: label, url });
  }
  return out;
}

/** Strips tags to get the notice description as plain text (used as extra context). */
export function noticeText(html: string): string {
  const main = html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html;
  return main
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40_000);
}

export async function fetchNotice(url: string): Promise<{ notice: string; docs: FetchedDoc[] }> {
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/html" } });
  if (!res.ok) throw new Error(`CanadaBuys returned ${res.status} for the notice page`);
  const html = await res.text();
  const links = findDocumentLinks(html);
  const docs: FetchedDoc[] = [];
  for (const l of links) {
    const r = await fetch(l.url, { headers: { "user-agent": UA } });
    if (!r.ok) throw new Error(`Could not download ${l.name} (${r.status})`);
    docs.push({ name: l.name, url: l.url, data: new Uint8Array(await r.arrayBuffer()) });
  }
  return { notice: noticeText(html), docs };
}
