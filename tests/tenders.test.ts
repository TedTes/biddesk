import { describe, expect, it } from "vitest";
import { routeAccess } from "../lib/auth/policy";
import { profileKey } from "../lib/relevance";
import { csvToTenders, inRegion, isBiddable, keywordHit, normSol, parseCsv, provinceCode, regionCodes, regionLabel, torontoToIso } from "../lib/tenders";

const H = [
  "title-titre-eng", "referenceNumber-numeroReference", "solicitationNumber-numeroSollicitation", "publicationDate-datePublication",
  "tenderClosingDate-appelOffresDateCloture", "tenderStatus-appelOffresStatut-eng", "unspsc", "unspscDescription-eng",
  "gsinDescription-nibsDescription-eng", "regionsOfDelivery-regionsLivraison-eng", "regionsOfOpportunity-regionAppelOffres-eng",
  "contractingEntityName-nomEntitContractante-eng", "noticeType-avisType-eng", "procurementMethod-methodeApprovisionnement-eng",
  "tenderDescription-descriptionAppelOffres-eng",
];
const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
const csv = (rows: string[][]) => "﻿" + [H, ...rows].map((r) => r.map(q).join(",")).join("\r\n") + "\r\n";

describe("tender feed", () => {
  it("parses quoted CSV with commas, quotes and newlines", () => {
    expect(parseCsv('a,"b, ""c""","d\ne"\r\n1,2,3\n')).toEqual([["a", 'b, "c"', "d\ne"], ["1", "2", "3"]]);
  });

  it("maps regions to provinces", () => {
    expect(regionCodes(["Quebec (except NCR)", "Saguenay"])).toEqual(["QC"]);
    expect(regionCodes(["National Capital Region (NCR)"]).sort()).toEqual(["ON", "QC"]);
    expect(regionCodes(["Nunavut Territory", "Canada"])).toEqual(["NU"]);
    expect(regionCodes(["Canada"])).toEqual(["CA"]);
    expect(regionCodes(["United States of America"])).toEqual([]);
    expect(regionCodes(["Ottawa"])).toEqual(["ON"]);
    expect(regionCodes(["Montréal", "Edmonton"]).sort()).toEqual(["AB", "QC"]);
  });

  it("reads closing times as Toronto time (EST and EDT)", () => {
    expect(torontoToIso("2027-01-14T23:59:00")).toBe("2027-01-15T04:59:00.000Z");
    expect(torontoToIso("2027-07-14T14:00:00")).toBe("2027-07-14T18:00:00.000Z");
  });

  it("turns rows into tenders, one per solicitation, with a CanadaBuys notice link", () => {
    const ts = csvToTenders(csv([
      ["First aid training", "cb-746-72356586", "21C50-27-5462734", "2026-12-10", "2026-12-22T14:00:00", "Open", "*86101700", "*Vocational training", "", "*Canada", "", "CSC", "*Request for Proposal", "*Competitive - Open bidding", "Old text"],
      ["First aid training (amended)", "cb-746-72356586", "21C50-27-5462734", "2026-12-10", "2026-12-23T14:00:00", "Open", "", "", "", "*Saskatchewan\n*Manitoba", "*Regina", "CSC", "*Request for Proposal", "", "  Deliver   first aid courses. "],
      ["Lease in Saguenay", "MX-443841357513", "", "", "2027-01-14T23:59:00", "Open", "", "", "", "*United States of America", "", "PSPC", "*Request for Information", "", ""],
      ["Office cleaning", "cb-9-9", "Y-1", "", "", "Open", "", "", "", "*Ottawa", "", "PSPC", "", "", ""],
      ["Repairs", "cb-1-2", "X-1", "", "", "Open", "", "", "", "", "*Saguenay\n*Quebec (except NCR)", "PSPC", "", "", ""],
    ]));
    expect(ts).toHaveLength(4);
    expect(ts.find((t) => t.solicitation_number === "Y-1")!.regions).toEqual(["ON"]);
    const fa = ts.find((t) => t.solicitation_number === "21C50-27-5462734")!;
    expect(fa.title).toBe("First aid training (amended)");
    expect(fa.regions.sort()).toEqual(["MB", "SK"]);
    expect(regionLabel(fa)).toBe("Saskatchewan, Manitoba");
    expect(fa.description).toBe("Deliver first aid courses.");
    expect(fa.notice_url).toBe("https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-746-72356586");
    const mx = ts.find((t) => t.reference === "MX-443841357513")!;
    expect(mx.solicitation_number).toBe("MX-443841357513");
    expect(mx.notice_url.endsWith("/mx-443841357513")).toBe(true);
    expect(mx.regions).toEqual([]);
    expect(isBiddable(mx)).toBe(false);
    // No delivery region: the region of opportunity is used.
    const rp = ts.find((t) => t.solicitation_number === "X-1")!;
    expect(rp.regions).toEqual(["QC"]);
    expect(regionLabel(rp)).toBe("Saguenay, Quebec (except NCR)");
  });

  it("drops notices you cannot bid on", () => {
    const t = { notice_type: "Request for Proposal", procurement_method: "Competitive - Open bidding", title: "Cleaning services" };
    expect(isBiddable(t)).toBe(true);
    expect(isBiddable({ ...t, notice_type: "Advance Contract Award Notice" })).toBe(false);
    expect(isBiddable({ ...t, notice_type: "", procurement_method: "Advance contract award notice" })).toBe(false);
    expect(isBiddable({ ...t, notice_type: "", title: "W3371 Request for Information - Navy" })).toBe(false);
    expect(isBiddable({ ...t, title: "RFI: drone services" })).toBe(false);
  });

  it("picks candidates by keyword at word starts and by region (national always)", () => {
    const t = { title: "First Aid Training - SK and MB", category: "Vocational training", regions: ["SK", "MB"] };
    expect(keywordHit(t, ["first aid"])).toBe(true);
    expect(keywordHit(t, ["aid"])).toBe(true);
    expect(keywordHit({ title: "Paid parking", category: "" }, ["aid"])).toBe(false);
    expect(keywordHit(t, ["cleaning"])).toBe(false);
    expect(keywordHit(t, [])).toBe(false);
    expect(keywordHit({ title: "Grounds maintenance", category: "", description: "Removal of snow and ice at the depot." }, ["snow removal"])).toBe(true);
    expect(keywordHit({ title: "Snowblower supply", category: "", description: "" }, ["snow removal"])).toBe(false);
    expect(inRegion(t, ["MB"])).toBe(true);
    expect(inRegion(t, ["ON"])).toBe(false);
    expect(inRegion({ regions: ["CA"] }, ["ON"])).toBe(true);
    expect(inRegion({ regions: [] }, ["ON"])).toBe(false);
  });

  it("reads provinces typed as codes or names, and keys profiles regardless of order", () => {
    expect(provinceCode("sk")).toBe("SK");
    expect(provinceCode("Québec")).toBe("QC");
    expect(provinceCode("first aid")).toBeNull();
    expect(profileKey({ keywords: ["First aid", "training"], provinces: ["SK", "MB"] }))
      .toBe(profileKey({ keywords: ["training", "first aid "], provinces: ["MB", "SK"] }));
    expect(profileKey({ keywords: ["first aid"], provinces: [] })).not.toBe(profileKey({ keywords: ["first aid"], provinces: ["SK"] }));
  });

  it("compares solicitation numbers however they are written", () => {
    expect(normSol("21C50-27-5462734")).toBe(normSol("21c50 27 5462734"));
  });

  it("keeps preferences private and the cron route reachable", () => {
    expect(routeAccess("/api/prefs")).toBe("api");
    expect(routeAccess("/app/find")).toBe("page");
    expect(routeAccess("/api/cron/tenders")).toBe("public");
  });
});

import { shortReason } from "../lib/relevance";
describe("relevance reason", () => {
  it("stays under 10 words", () => {
    expect(shortReason("Janitorial services for a federal office building.")).toBe("Janitorial services for a federal office building");
    const long = shortReason("one two three four five six seven eight nine ten eleven");
    expect(long.replace("…", "").split(" ")).toHaveLength(9);
    expect(long.endsWith("…")).toBe(true);
  });
});
