import { extractText, getDocumentProxy } from "unpdf";
import type { PageText } from "./types";

export class PdfError extends Error {}

/** Extract text page by page. Throws PdfError for encrypted or unreadable files. */
export async function pdfToPages(name: string, data: Uint8Array): Promise<PageText[]> {
  let pdf;
  try {
    pdf = await getDocumentProxy(new Uint8Array(data));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/password/i.test(msg)) throw new PdfError(`${name} is password-protected`);
    throw new PdfError(`${name} could not be read as a PDF (${msg})`);
  }
  const { text } = await extractText(pdf, { mergePages: false });
  return text.map((t, i) => ({ document: name, page: i + 1, text: t.replace(/[ \t]+/g, " ").trim() }));
}

/** True when a PDF has almost no extractable text, i.e. it is probably a scan. */
export function looksScanned(pages: PageText[]): boolean {
  const chars = pages.reduce((a, p) => a + p.text.length, 0);
  return pages.length > 0 && chars / pages.length < 80;
}

export function pagesToPrompt(pages: PageText[], maxChars = 600_000): { text: string; truncated: boolean } {
  let out = "";
  let truncated = false;
  for (const p of pages) {
    const block = `\n=== DOCUMENT: ${p.document} | PAGE ${p.page} ===\n${p.text}\n`;
    if (out.length + block.length > maxChars) {
      truncated = true;
      break;
    }
    out += block;
  }
  return { text: out, truncated };
}
