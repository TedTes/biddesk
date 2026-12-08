import { loadPack } from "@/lib/store";
import { packToXlsx } from "@/lib/xlsx";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pack = await loadPack(id);
  if (!pack) return new Response("Not found", { status: 404 });
  const buf = await packToXlsx(pack);
  const name = (pack.tender.solicitation_number || pack.id).replace(/[^A-Za-z0-9._-]+/g, "-");
  return new Response(new Uint8Array(buf), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="bid-checklist-${name}.xlsx"`,
    },
  });
}
