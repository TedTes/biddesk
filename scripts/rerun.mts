/**
 * Re-runs the analysis of an existing pack from its CanadaBuys link, keeping its id and share link.
 * Usage: ANTHROPIC_API_KEY=... [DATABASE_URL=...] npx tsx scripts/rerun.mts <pack id>
 */
import { fetchNotice } from "../lib/canadabuys";
import { extractTender } from "../lib/extract";
import { looksScanned, pagesToPrompt, pdfToPages } from "../lib/pdf";
import { loadPack, updatePack } from "../lib/store";
import type { PageText } from "../lib/types";
import { verificationSummary, verifyAll } from "../lib/verify";

const id = process.argv[2];
if (!id || !process.env.ANTHROPIC_API_KEY) {
  console.error("Usage: ANTHROPIC_API_KEY=... npx tsx scripts/rerun.mts <pack id>");
  process.exit(1);
}
const old = await loadPack(id);
if (!old) throw new Error(`No pack ${id}`);
if (!old.input.url) throw new Error("This pack was built from uploaded PDFs; there is no link to fetch them again.");

const { notice, docs } = await fetchNotice(old.input.url);
const pages: PageText[] = [];
const notes: string[] = [];
for (const d of docs) {
  const p = await pdfToPages(d.name, d.data);
  if (looksScanned(p)) notes.push(`${d.name} looks scanned (little text). Results for it may be incomplete.`);
  pages.push(...p);
}
const { text, truncated } = pagesToPrompt(pages);
if (truncated) notes.push("The documents were very long and were cut off at the end. Check the last sections by hand.");

const t0 = Date.now();
const tender = await extractTender(text || "(no documents; use the notice text)", notice);
const verification = verifyAll(tender, pages);
await updatePack({ ...old, input: { url: old.input.url, documents: docs.map((d) => d.name) }, notes, tender, verification });
const s = verificationSummary(verification);
console.log(`Pack ${id} re-run in ${((Date.now() - t0) / 1000).toFixed(0)}s: ${tender.requirements.length} requirements, ${tender.traps.length} traps`);
console.log(`Citations: ${s.verified} verified of ${s.total}`);
console.log(`verdict_short (${tender.verdict_short.split(/\s+/).length} words): ${tender.verdict_short}`);
