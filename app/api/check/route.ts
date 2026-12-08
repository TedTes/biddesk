import { NextResponse } from "next/server";
import { checkPackage, type UploadedFile } from "@/lib/checker";
import { pdfToPages } from "@/lib/pdf";
import { loadPack } from "@/lib/store";

export const runtime = "nodejs";
export const maxDuration = 120;

/** POST multipart: packId, files[], slots[] (index into files_to_send for each file, or -1). */
export async function POST(req: Request) {
  const form = await req.formData();
  const pack = await loadPack(String(form.get("packId") || ""));
  if (!pack) return NextResponse.json({ error: "Bid pack not found." }, { status: 404 });
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  const slots = form.getAll("slots").map((s) => Number(s));
  if (files.length === 0) return NextResponse.json({ error: "Upload the bid files to check." }, { status: 400 });

  const uploaded: UploadedFile[] = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const u: UploadedFile = { name: f.name, size: f.size, slot: Number.isFinite(slots[i]) ? slots[i] : -1, pages: null };
    if (/\.pdf$/i.test(f.name)) {
      try {
        u.pages = await pdfToPages(f.name, new Uint8Array(await f.arrayBuffer()));
      } catch (e) {
        u.readError = e instanceof Error ? e.message : String(e);
      }
    }
    uploaded.push(u);
  }
  return NextResponse.json({ results: checkPackage(pack.tender, uploaded) });
}
