import { NextResponse } from "next/server";
import { fetchNotice, isCanadaBuysNotice } from "@/lib/canadabuys";
import { extractTender, hasApiKey } from "@/lib/extract";
import { looksScanned, pagesToPrompt, pdfToPages, PdfError } from "@/lib/pdf";
import { newId, savePack } from "@/lib/store";
import type { Pack, PageText } from "@/lib/types";
import { verifyAll } from "@/lib/verify";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * POST multipart form:
 *  - url: CanadaBuys tender notice URL (optional)
 *  - files: one or more solicitation PDFs (optional)
 * At least one is required. Returns { id } of the saved pack.
 */
export async function POST(req: Request) {
  if (!hasApiKey()) {
    return NextResponse.json(
      { error: "No ANTHROPIC_API_KEY is set, so only the sample pack is available. Add a key to .env.local and restart." },
      { status: 400 },
    );
  }
  const form = await req.formData();
  const url = String(form.get("url") || "").trim();
  const uploads = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  const notes: string[] = [];
  const pages: PageText[] = [];
  const names: string[] = [];
  let notice: string | undefined;

  try {
    if (url) {
      if (!isCanadaBuysNotice(url)) {
        return NextResponse.json({ error: "That link is not a CanadaBuys tender notice. Upload the PDFs instead." }, { status: 400 });
      }
      const fetched = await fetchNotice(url);
      notice = fetched.notice;
      if (fetched.docs.length === 0) notes.push("The notice page lists no PDF documents. The brief is based on the notice text only.");
      for (const d of fetched.docs) {
        const p = await pdfToPages(d.name, d.data);
        if (looksScanned(p)) notes.push(`${d.name} looks scanned (little text). Results for it may be incomplete.`);
        pages.push(...p);
        names.push(d.name);
      }
    }
    for (const f of uploads) {
      if (!/\.pdf$/i.test(f.name)) {
        notes.push(`${f.name} was skipped: only PDF files are read for now.`);
        continue;
      }
      const p = await pdfToPages(f.name, new Uint8Array(await f.arrayBuffer()));
      if (looksScanned(p)) notes.push(`${f.name} looks scanned (little text). Results for it may be incomplete.`);
      pages.push(...p);
      names.push(f.name);
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: e instanceof PdfError ? msg : `Could not get the tender documents: ${msg}` }, { status: 400 });
  }

  if (pages.length === 0 && !notice) {
    return NextResponse.json({ error: "Add a CanadaBuys link or upload the solicitation PDFs." }, { status: 400 });
  }

  const { text, truncated } = pagesToPrompt(pages);
  if (truncated) notes.push("The documents were very long and were cut off at the end. Check the last sections by hand.");

  try {
    const tender = await extractTender(text || "(no documents; use the notice text)", notice);
    const pack: Pack = {
      id: newId(),
      created_at: new Date().toISOString(),
      input: { url: url || undefined, documents: names },
      sample: false,
      notes,
      tender,
      verification: verifyAll(tender, pages),
    };
    await savePack(pack);
    return NextResponse.json({ id: pack.id });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: `Analysis failed: ${msg}` }, { status: 502 });
  }
}
