import { readFileSync, rmSync } from "fs";
import os from "os";
import path from "path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/extract", () => ({
  hasApiKey: () => true,
  extractTender: vi.fn(async () => ({
    title: "Window cleaning", buyer: "Test", solicitation_number: null, summary: "s",
    closing_date: "2026-12-22", closing_time: null, questions_deadline: null, questions_rule: null,
    submission_method: "Email", file_rules: [], max_attachment_mb: 10, selection_method: "Lowest price",
    contract_term: "1 year", estimated_volume: null, security: null, insurance: null,
    eligibility_checks: [],
    requirements: [
      { id: "M1", title: "WSIB", what_to_provide: "x", when: "at_closing", kind: "mandatory", points: null, source: { document: "rfp.pdf", page: 2, quote: "proof of WSIB coverage valid at bid closing" } },
      { id: "M9", title: "Made up", what_to_provide: "x", when: "at_closing", kind: "mandatory", points: null, source: { document: "rfp.pdf", page: 2, quote: "The bidder must own a helicopter fleet of twelve" } },
    ],
    files_to_send: [], traps: [], verdict: "Go", verdict_short: "Go",
  })),
}));

describe("POST /api/analyze", () => {
  it("reads uploaded PDFs, verifies citations and saves a pack", async () => {
    const dir = path.join(os.tmpdir(), `biddesk-test-${Date.now()}`);
    process.env.DATA_DIR = dir;
    const { POST } = await import("../app/api/analyze/route");
    const { loadPack } = await import("../lib/store");
    const fd = new FormData();
    fd.append("files", new File([readFileSync(path.join(__dirname, "fixtures", "rfp.pdf"))], "rfp.pdf", { type: "application/pdf" }));
    const res = await POST(new Request("http://x/api/analyze", { method: "POST", body: fd }));
    expect(res.status).toBe(200);
    const { id } = await res.json();
    const pack = await loadPack(id);
    expect(pack?.verification["requirements.0"].status).toBe("verified");
    expect(pack?.verification["requirements.1"].status).toBe("not_found");
    rmSync(dir, { recursive: true, force: true });
  });
});
