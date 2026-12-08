import type { PageText, SourceT, TenderExtraction, VerifiedSource } from "./types";

/** Lowercase, unify quotes/dashes, drop punctuation, collapse whitespace. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”″]/g, '"')
    .replace(/[‐-―−]/g, "-")
    .replace(/-\s*\n\s*/g, "")
    .replace(/[^\p{L}\p{N}$%]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenCoverage(quote: string, page: string): number {
  const q = quote.split(" ").filter((w) => w.length > 2);
  if (q.length === 0) return 0;
  const set = new Set(page.split(" "));
  return q.filter((w) => set.has(w)).length / q.length;
}

/**
 * Checks a cited quote against the extracted page text.
 * verified: the quote appears on the cited page (or elsewhere in the same document, reported as found_page).
 * approximate: nearly all of the quote's words appear on the cited page (wording slightly changed).
 * not_found: neither; the item must be checked by hand.
 */
export function verifySource(src: SourceT, pages: PageText[]): VerifiedSource {
  const q = normalize(src.quote);
  if (q.length < 8) return { ...src, status: "not_found" };
  const docPages = pages.filter((p) => normalize(p.document) === normalize(src.document));
  const pool = docPages.length ? docPages : pages;
  const cited = pool.find((p) => p.page === src.page);
  if (cited && normalize(cited.text).includes(q)) return { ...src, status: "verified" };
  for (const p of pool) {
    if (normalize(p.text).includes(q)) return { ...src, status: "verified", found_page: p.page };
  }
  if (cited && tokenCoverage(q, normalize(cited.text)) >= 0.9) return { ...src, status: "approximate" };
  return { ...src, status: "not_found" };
}

export function verifyAll(t: TenderExtraction, pages: PageText[]): Record<string, VerifiedSource> {
  const out: Record<string, VerifiedSource> = {};
  t.requirements.forEach((r, i) => (out[`requirements.${i}`] = verifySource(r.source, pages)));
  t.eligibility_checks.forEach((r, i) => (out[`eligibility_checks.${i}`] = verifySource(r.source, pages)));
  t.traps.forEach((r, i) => (out[`traps.${i}`] = verifySource(r.source, pages)));
  return out;
}

export function verificationSummary(v: Record<string, VerifiedSource>) {
  const vals = Object.values(v);
  return {
    total: vals.length,
    verified: vals.filter((x) => x.status === "verified").length,
    approximate: vals.filter((x) => x.status === "approximate").length,
    not_found: vals.filter((x) => x.status === "not_found").length,
  };
}
