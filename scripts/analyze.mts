/**
 * Analyze local tender PDFs from the command line and report how many citations check out.
 * Usage: npx tsx scripts/analyze.mts path/to/rfp.pdf [more.pdf ...]
 * Writes the pack to data/packs/<id>.json and prints its id; open /pack/<id> in the app.
 */
import { readFileSync } from "fs";
import path from "path";
import { extractTender } from "../lib/extract";
import { pagesToPrompt, pdfToPages } from "../lib/pdf";
import { newId, savePack } from "../lib/store";
import type { PageText } from "../lib/types";
import { verificationSummary, verifyAll } from "../lib/verify";

const files = process.argv.slice(2);
if (!files.length || !process.env.ANTHROPIC_API_KEY) {
  console.error("Usage: ANTHROPIC_API_KEY=... npx tsx scripts/analyze.mts file.pdf [...]");
  process.exit(1);
}
const pages: PageText[] = [];
for (const f of files) pages.push(...(await pdfToPages(path.basename(f), new Uint8Array(readFileSync(f)))));
const { text, truncated } = pagesToPrompt(pages);
const t0 = Date.now();
const tender = await extractTender(text);
const verification = verifyAll(tender, pages);
const id = newId();
await savePack({ id, created_at: new Date().toISOString(), input: { documents: files.map((f) => path.basename(f)) }, sample: false, notes: truncated ? ["Documents truncated"] : [], tender, verification });
const s = verificationSummary(verification);
console.log(`Pack ${id} in ${((Date.now() - t0) / 1000).toFixed(0)}s: ${tender.requirements.length} requirements, ${tender.traps.length} traps`);
console.log(`Citations: ${s.verified} verified, ${s.approximate} approximate, ${s.not_found} not found (of ${s.total})`);
for (const [k, v] of Object.entries(verification)) if (v.status === "not_found") console.log(`  check by hand: ${k} p.${v.page} "${v.quote}"`);
