import ExcelJS from "exceljs";
import type { Pack } from "./types";

const WHEN: Record<string, string> = {
  at_closing: "With the bid",
  on_request: "On request",
  after_award: "After award",
  unclear: "Check tender",
};

const STATUS: Record<string, string> = {
  verified: "Quote found",
  approximate: "Close match",
  not_found: "Check by hand",
  sample: "Sample",
};

export async function packToXlsx(p: Pack): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "BidDesk";
  const t = p.tender;

  const ws = wb.addWorksheet("Checklist", { views: [{ state: "frozen", ySplit: 4 }] });
  ws.getCell("A1").value = t.title;
  ws.getCell("A1").font = { bold: true, size: 14 };
  ws.getCell("A2").value = `${t.buyer}${t.solicitation_number ? " · " + t.solicitation_number : ""} · Closes ${t.closing_date ?? "?"} ${t.closing_time ?? ""}`;
  ws.columns = [
    { key: "id", width: 10 },
    { key: "title", width: 32 },
    { key: "what", width: 60 },
    { key: "when", width: 16 },
    { key: "kind", width: 14 },
    { key: "points", width: 8 },
    { key: "src", width: 28 },
    { key: "check", width: 16 },
    { key: "done", width: 10 },
    { key: "owner", width: 14 },
  ];
  const head = ws.getRow(4);
  head.values = ["ID", "Requirement", "What to provide", "When", "Type", "Points", "Source", "Source check", "Done", "Owner"];
  head.font = { bold: true };
  head.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7E4DF" } };
    c.border = { bottom: { style: "thin" } };
  });
  t.requirements.forEach((r, i) => {
    const v = p.verification[`requirements.${i}`];
    const page = v?.found_page ?? r.source.page;
    const row = ws.addRow({
      id: r.id,
      title: r.title,
      what: r.what_to_provide,
      when: WHEN[r.when] ?? r.when,
      kind: r.kind,
      points: r.points ?? "",
      src: `${r.source.document}, p. ${page}`,
      check: STATUS[v?.status ?? "not_found"],
      done: "",
      owner: "",
    });
    row.alignment = { vertical: "top", wrapText: true };
  });

  const tr = wb.addWorksheet("Traps");
  tr.columns = [{ header: "Mistake to avoid", width: 50 }, { header: "Detail", width: 80 }];
  tr.getRow(1).font = { bold: true };
  t.traps.forEach((x) => tr.addRow([x.title, x.detail]).alignment = { wrapText: true, vertical: "top" });

  const fs = wb.addWorksheet("Files to send");
  fs.columns = [{ header: "File", width: 30 }, { header: "Contents", width: 90 }];
  fs.getRow(1).font = { bold: true };
  t.files_to_send.forEach((f) => fs.addRow([f.name + (f.is_financial ? " (prices here only)" : ""), f.contents.join("\n")]).alignment = { wrapText: true, vertical: "top" });

  return Buffer.from(await wb.xlsx.writeBuffer());
}
