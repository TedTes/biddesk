import type { PageText, TenderExtraction } from "./types";

export type Level = "pass" | "warn" | "fail";

export interface CheckResult {
  level: Level;
  title: string;
  detail: string;
}

export interface UploadedFile {
  name: string;
  size: number;
  /** Which file of the tender this upload is meant to be, by index into files_to_send; -1 if unassigned. */
  slot: number;
  pages: PageText[] | null;
  readError?: string;
}

const PRICE_RE = /\$\s?\d[\d,]*(?:\.\d{2})?|\b\d[\d,]*\.\d{2}\s?(?:\$|CAD)\b/g;
const BAD_EXT = /\.(jpe?g|gif|tiff?|png|exe|zip)$/i;

/** Finds dollar amounts in text, ignoring amounts the tender itself states (e.g. insurance limits). */
export function findPrices(text: string, ignore: string[] = []): string[] {
  const ignored = new Set(ignore.map((s) => s.replace(/[\s,$]/g, "")));
  const hits = text.match(PRICE_RE) ?? [];
  return [...new Set(hits)].filter((h) => !ignored.has(h.replace(/[\s,$]|CAD/g, "")));
}

/** Dollar figures the tender mentions itself, so a bid quoting e.g. "$2,000,000 liability" is not flagged. */
export function tenderAmounts(t: TenderExtraction): string[] {
  const blob = [t.insurance ?? "", t.security ?? "", ...t.requirements.map((r) => r.what_to_provide)].join(" ");
  return findPrices(blob);
}

export function checkPackage(t: TenderExtraction, files: UploadedFile[]): CheckResult[] {
  const out: CheckResult[] = [];
  const expected = t.files_to_send.length;

  if (expected > 0) {
    const assigned = new Set(files.filter((f) => f.slot >= 0).map((f) => f.slot));
    const missing = t.files_to_send.filter((_, i) => !assigned.has(i)).map((f) => f.name);
    out.push(
      missing.length
        ? { level: "fail", title: "Missing files", detail: `No upload assigned to: ${missing.join(", ")}.` }
        : { level: "pass", title: "All files present", detail: `${expected} expected, ${expected} assigned.` },
    );
  }

  const maxMb = t.max_attachment_mb;
  for (const f of files) {
    const mb = f.size / (1024 * 1024);
    if (BAD_EXT.test(f.name)) out.push({ level: "fail", title: `${f.name}: file type not accepted`, detail: "Image, executable and archive files are commonly rejected. Convert to PDF." });
    if (maxMb && mb > maxMb) out.push({ level: "fail", title: `${f.name} is too large`, detail: `${mb.toFixed(1)} MB; the limit is ${maxMb} MB.` });
    if (f.readError) out.push({ level: "fail", title: `${f.name} could not be read`, detail: f.readError });
  }
  if (maxMb) {
    const total = files.reduce((a, f) => a + f.size, 0) / (1024 * 1024);
    if (total > maxMb)
      out.push({ level: "warn", title: "Total size over the per-email limit", detail: `All files together are ${total.toFixed(1)} MB. If they go in one email, split them so each email is under ${maxMb} MB.` });
  }

  const ignore = tenderAmounts(t);
  for (const f of files) {
    if (!f.pages || f.slot < 0) continue;
    const slot = t.files_to_send[f.slot];
    if (!slot || slot.is_financial) continue;
    const text = f.pages.map((p) => p.text).join(" ");
    const prices = findPrices(text, ignore);
    if (prices.length)
      out.push({ level: "fail", title: `Possible prices in ${slot.name}`, detail: `Found ${prices.slice(0, 4).join(", ")} in ${f.name}. Prices usually belong only in the financial file. Remove them or confirm they are not prices.` });
  }

  const allText = files.flatMap((f) => f.pages ?? []).map((p) => p.text).join(" ").toLowerCase();
  if (allText.length > 0) {
    for (const r of t.requirements.filter((x) => x.kind === "mandatory" && x.when === "at_closing")) {
      const id = r.id.toLowerCase();
      // Only labels the tender itself uses (M1, MT2, R3). Labels we create contain a hyphen (FORM-1) and are skipped.
      const looksLikeLabel = /^[a-z]{1,3}\d+[a-z]?$/.test(id);
      if (looksLikeLabel && !new RegExp(`\\b${id}\\b`).test(allText))
        out.push({ level: "warn", title: `${r.id} not referenced`, detail: `No mention of "${r.id}" (${r.title}) in the bid files. Evaluators look for each criterion by its label.` });
    }
  }

  if (!out.some((r) => r.level !== "pass"))
    out.push({ level: "pass", title: "No problems found", detail: "Still read the bid once against the checklist before sending." });
  return out;
}
