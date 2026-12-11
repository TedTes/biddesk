import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { addBusinessDays, buildCalendar } from "../lib/calendar";
import { findDocumentLinks } from "../lib/canadabuys";
import { checkPackage, findPrices } from "../lib/checker";
import { pdfToPages } from "../lib/pdf";
import type { PageText, TenderExtraction } from "../lib/types";
import { verifySource } from "../lib/verify";

const fx = (n: string) => new Uint8Array(readFileSync(path.join(__dirname, "fixtures", n)));

const tender: TenderExtraction = {
  title: "Window cleaning",
  buyer: "Test Dept",
  solicitation_number: "T-1",
  summary: "",
  closing_date: "2026-12-22",
  closing_time: "14:00 EST",
  questions_deadline: "2026-12-15",
  questions_rule: null,
  submission_method: "Email",
  file_rules: [],
  max_attachment_mb: 10,
  selection_method: "Lowest price",
  contract_term: "1 year",
  estimated_volume: null,
  winner_short: "Lowest price",
  volume_short: "Not stated",
  term_short: "1 year",
  security: null,
  insurance: "$2,000,000 liability",
  eligibility_checks: [],
  requirements: [
    { id: "M1", title: "WSIB", what_to_provide: "", when: "at_closing", kind: "mandatory", points: null, source: { document: "rfp.pdf", page: 2, quote: "" } },
    { id: "M2", title: "Experience", what_to_provide: "", when: "at_closing", kind: "mandatory", points: null, source: { document: "rfp.pdf", page: 2, quote: "" } },
  ],
  files_to_send: [
    { name: "Technical bid", is_financial: false, contents: [] },
    { name: "Financial bid", is_financial: true, contents: [] },
  ],
  traps: [],
  verdict: "",
  verdict_short: "",
};

describe("pdf", () => {
  it("extracts text page by page", async () => {
    const pages = await pdfToPages("rfp.pdf", fx("rfp.pdf"));
    expect(pages).toHaveLength(3);
    expect(pages[1].text).toContain("WSIB coverage");
    expect(pages[1].page).toBe(2);
  });
});

describe("verify", () => {
  let pages: PageText[];
  it("finds exact, moved and invented quotes", async () => {
    pages = await pdfToPages("rfp.pdf", fx("rfp.pdf"));
    expect(verifySource({ document: "rfp.pdf", page: 2, quote: "must provide proof of WSIB coverage valid at bid closing" }, pages).status).toBe("verified");
    const moved = verifySource({ document: "rfp.pdf", page: 1, quote: "Attachments must not exceed 10 MB" }, pages);
    expect(moved.status).toBe("verified");
    expect(moved.found_page).toBe(3);
    expect(verifySource({ document: "rfp.pdf", page: 2, quote: "The Bidder must hold ISO 9001 certification for five years" }, pages).status).toBe("not_found");
    expect(verifySource({ document: "rfp.pdf", page: 2, quote: "The Bidder must provide proof of WSIB coverage, valid at the bid closing" }, pages).status).toBe("approximate");
  });
});

describe("calendar", () => {
  it("counts business days", () => {
    expect(addBusinessDays("2026-12-22", -5)).toBe("2026-12-15");
    expect(addBusinessDays("2026-12-18", 1)).toBe("2026-12-21");
  });
  it("plans to closing and flags closed tenders", () => {
    const cal = buildCalendar("2026-12-07", "2026-12-22", "2026-12-15");
    expect(cal[0].date).toBe("2026-12-07");
    expect(cal.some((s) => s.date === "2026-12-15" && s.key)).toBe(true);
    expect(cal.some((s) => s.date === "2026-12-21")).toBe(true);
    expect(cal.at(-1)?.date).toBe("2026-12-22");
    expect(buildCalendar("2026-12-23", "2026-12-22", null)[0].text).toMatch(/closed/);
    expect(buildCalendar("2026-12-07", null, null)).toEqual([]);
  });
});

describe("canadabuys", () => {
  it("finds document links", () => {
    const html = `<a href="https://canadabuys.canada.ca/sites/default/files/webform/tender_notice/116037/5462734---rfp.pdf" class="x">5462734 - RFP.pdf</a>
      <a href="/sites/default/files/webform/tender_notice/116037/5462734---ddp.pdf">5462734 - DDP.pdf</a>
      <a href="/sites/default/files/webform/tender_notice/116037/5462734---rfp.pdf">dup</a>`;
    const links = findDocumentLinks(html);
    expect(links).toHaveLength(2);
    expect(links[1].url).toBe("https://canadabuys.canada.ca/sites/default/files/webform/tender_notice/116037/5462734---ddp.pdf");
    expect(links[0].name).toBe("5462734 - RFP.pdf");
  });
});

describe("checker", () => {
  it("finds prices but ignores tender amounts", () => {
    expect(findPrices("we charge $45.00 per hour and hold $2,000,000 liability", ["$2,000,000"])).toEqual(["$45.00"]);
  });
  it("flags prices in the technical file, missing labels and size", async () => {
    const tech = await pdfToPages("technical.pdf", fx("technical.pdf"));
    const fin = await pdfToPages("financial.pdf", fx("financial.pdf"));
    const res = checkPackage(tender, [
      { name: "technical.pdf", size: 1000, slot: 0, pages: tech },
      { name: "financial.pdf", size: 11 * 1024 * 1024, slot: 1, pages: fin },
    ]);
    const titles = res.map((r) => r.title).join(" | ");
    expect(titles).toContain("Possible prices in Technical bid");
    expect(titles).toContain("financial.pdf is too large");
    expect(titles).toContain("M2 not referenced");
    expect(titles).not.toContain("M1 not referenced");
    expect(titles).toContain("All files present");
  });
  it("reports missing files and bad types", () => {
    const res = checkPackage(tender, [{ name: "scan.jpg", size: 100, slot: 0, pages: null }]);
    const titles = res.map((r) => r.title).join(" | ");
    expect(titles).toContain("Missing files");
    expect(titles).toContain("file type not accepted");
  });
});
