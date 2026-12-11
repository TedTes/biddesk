/**
 * CanadaBuys open-data tender notices: CSV parsing, mapping to our Tender rows, and the
 * candidate filters for Find bids. Pure functions; storage is in tenderStore.ts and the
 * relevance check (Claude) in relevance.ts.
 */

export const FEEDS = {
  /** Notices published today (refreshed daily by CanadaBuys). */
  new: "https://canadabuys.canada.ca/opendata/pub/newTenderNotice-nouvelAvisAppelOffres.csv",
  /** Every open notice; used once to backfill. */
  open: "https://canadabuys.canada.ca/opendata/pub/openTenderNotice-ouvertAvisAppelOffres.csv",
} as const;

export interface Tender {
  solicitation_number: string;
  reference: string;
  title: string;
  buyer: string;
  /** UNSPSC codes, e.g. "80130000" (several joined with spaces). */
  category_code: string;
  /** UNSPSC / GSIN description, used for keyword matching. */
  category: string;
  /** Province codes (AB … YT) from the delivery region (else the region of opportunity); "CA" = national or not stated. */
  regions: string[];
  /** Delivery region as written by CanadaBuys, e.g. "Saskatchewan, Manitoba"; "" if not stated. */
  region_text: string;
  /** e.g. "Request for Proposal", "Request for Information", "Advance Contract Award Notice". */
  notice_type: string;
  /** e.g. "Competitive - Open bidding". */
  procurement_method: string;
  /** Start of the tender description (for relevance checks). */
  description: string;
  /** UTC ISO time; CanadaBuys gives Eastern local time. */
  closing_at: string | null;
  /** CanadaBuys notice page (works with the pack builder, even for MERX-hosted tenders). */
  notice_url: string;
  /** YYYY-MM-DD */
  posted_at: string | null;
  status: "open" | "closed" | string;
}

export interface Prefs {
  keywords: string[];
  provinces: string[];
}

export const PROVINCES: [string, string][] = [
  ["AB", "Alberta"], ["BC", "British Columbia"], ["MB", "Manitoba"], ["NB", "New Brunswick"],
  ["NL", "Newfoundland and Labrador"], ["NS", "Nova Scotia"], ["NT", "Northwest Territories"], ["NU", "Nunavut"],
  ["ON", "Ontario"], ["PE", "Prince Edward Island"], ["QC", "Quebec"], ["SK", "Saskatchewan"], ["YT", "Yukon"],
];

/** RFC 4180 CSV: quoted fields may hold commas, quotes ("") and newlines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let f = "";
  let q = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          f += '"';
          i++;
        } else q = false;
      } else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") {
      row.push(f);
      f = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(f);
      rows.push(row);
      row = [];
      f = "";
    } else f += c;
  }
  if (f !== "" || row.length) {
    row.push(f);
    rows.push(row);
  }
  return rows.filter((r) => r.some((x) => x !== ""));
}

/** CanadaBuys multi-value cells look like "*Ontario (except NCR)\n*Canada". */
const list = (v: string | undefined) =>
  (v ?? "").split(/\r?\n/).map((x) => x.replace(/^\*/, "").trim()).filter(Boolean);

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Cities CanadaBuys uses as delivery regions, by province. About one tender in ten names only
 * a city; without this they would match no province at all.
 */
const CITIES: Record<string, string> = {
  ottawa: "ON", toronto: "ON", kingston: "ON", petawawa: "ON", peterborough: "ON", belleville: "ON", gravenhurst: "ON",
  burlington: "ON", london: "ON", hamilton: "ON", "thunder bay": "ON", sudbury: "ON", "north bay": "ON", borden: "ON", trenton: "ON",
  montreal: "QC", "montreal-est": "QC", quebec: "QC", gatineau: "QC", longueuil: "QC", laval: "QC", sherbrooke: "QC",
  drummondville: "QC", "saint-hyacinthe": "QC", saguenay: "QC", gaspe: "QC", "gaspesie–iles-de-la-madeleine": "QC",
  "gaspesie-iles-de-la-madeleine": "QC", "trois-rivieres": "QC", rimouski: "QC", valcartier: "QC", "saint-jean-sur-richelieu": "QC",
  edmonton: "AB", calgary: "AB", "cold lake": "AB", wainwright: "AB", "medicine hat": "AB",
  winnipeg: "MB", shilo: "MB", brandon: "MB",
  regina: "SK", saskatoon: "SK", dundurn: "SK", "moose jaw": "SK", "prince albert": "SK",
  vancouver: "BC", victoria: "BC", esquimalt: "BC", comox: "BC", nanaimo: "BC", kelowna: "BC", surrey: "BC",
  halifax: "NS", dartmouth: "NS", greenwood: "NS", sydney: "NS", "st. john's": "NL", "goose bay": "NL", gander: "NL",
  fredericton: "NB", moncton: "NB", "saint john": "NB", "saint andrews": "NB", gagetown: "NB",
  charlottetown: "PE", summerside: "PE", whitehorse: "YT", yellowknife: "NT", inuvik: "NT", iqaluit: "NU", "clyde river": "NU",
};

/** Region names (provinces, NCR, known cities) to province codes; "CA" for Canada. Foreign regions give nothing. */
export function regionCodes(regions: string[]): string[] {
  const out = new Set<string>();
  for (const r of regions.map(fold)) {
    if (r === "canada") out.add("CA");
    else if (r.startsWith("national capital region")) {
      out.add("ON");
      out.add("QC");
    } else if (CITIES[r]) out.add(CITIES[r]);
    else {
      for (const [code, name] of PROVINCES) if (r.startsWith(fold(name))) out.add(code);
    }
  }
  // "Canada, British Columbia" means the work is in BC: a named province wins over "Canada".
  if (out.size > 1) out.delete("CA");
  return [...out];
}

/** A province typed by code or name ("sk", "Saskatchewan"), or null. */
export function provinceCode(s: string): string | null {
  const v = fold(s.trim());
  if (!v) return null;
  const hit = PROVINCES.find(([code, name]) => code.toLowerCase() === v || fold(name) === v);
  return hit ? hit[0] : null;
}

/** "2027-01-14T23:59:00" in Toronto time to a UTC ISO string. */
export function torontoToIso(local: string): string | null {
  const m = local.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;
  const [y, mo, d, h = "23", mi = "59", se = "0"] = m.slice(1);
  const asUtc = Date.UTC(+y, +mo - 1, +d, +h, +mi, +se);
  // The zone's offset at that moment (EST -5 / EDT -4).
  const name = new Intl.DateTimeFormat("en-US", { timeZone: "America/Toronto", timeZoneName: "shortOffset" })
    .formatToParts(new Date(asUtc))
    .find((p) => p.type === "timeZoneName")?.value;
  const off = Number(name?.match(/GMT([+-]\d+)/)?.[1] ?? -5);
  return new Date(asUtc - off * 3600_000).toISOString();
}

export const noticeUrl = (reference: string) =>
  `https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/${reference.toLowerCase()}`;

/** CSV text to tenders, one per solicitation number (the last row wins, i.e. the latest amendment). */
export function csvToTenders(text: string): Tender[] {
  const [head, ...rows] = parseCsv(text);
  if (!head) return [];
  const col = (name: string) => head.indexOf(name);
  const C = {
    title: col("title-titre-eng"),
    ref: col("referenceNumber-numeroReference"),
    sol: col("solicitationNumber-numeroSollicitation"),
    pub: col("publicationDate-datePublication"),
    close: col("tenderClosingDate-appelOffresDateCloture"),
    status: col("tenderStatus-appelOffresStatut-eng"),
    unspsc: col("unspsc"),
    unspscD: col("unspscDescription-eng"),
    gsinD: col("gsinDescription-nibsDescription-eng"),
    deliv: col("regionsOfDelivery-regionsLivraison-eng"),
    opp: col("regionsOfOpportunity-regionAppelOffres-eng"),
    type: col("noticeType-avisType-eng"),
    method: col("procurementMethod-methodeApprovisionnement-eng"),
    desc: col("tenderDescription-descriptionAppelOffres-eng"),
    buyer: col("contractingEntityName-nomEntitContractante-eng"),
  };
  if (C.title < 0 || C.ref < 0) throw new Error("Unexpected CanadaBuys CSV columns");
  const out = new Map<string, Tender>();
  for (const r of rows) {
    const ref = r[C.ref]?.trim();
    if (!ref) continue;
    const sol = r[C.sol]?.trim() || ref;
    const deliv = list(r[C.deliv]);
    const opp = list(r[C.opp]);
    const dCodes = regionCodes(deliv);
    const codes = dCodes.length ? dCodes : regionCodes(opp);
    out.set(sol, {
      solicitation_number: sol,
      reference: ref,
      title: r[C.title]?.replace(/\s+/g, " ").trim() || "(untitled)",
      buyer: r[C.buyer]?.trim() ?? "",
      category_code: list(r[C.unspsc]).join(" "),
      category: [...list(r[C.unspscD]), ...list(r[C.gsinD])].join("; "),
      // Nothing stated anywhere: treated as national. Only foreign regions or cities: [] (never matches a province).
      regions: codes.length ? codes : deliv.length || opp.length ? [] : ["CA"],
      region_text: (deliv.length ? deliv : opp).join(", "),
      notice_type: list(r[C.type]).join(", "),
      procurement_method: list(r[C.method]).join(", "),
      description: (r[C.desc] ?? "").replace(/\s+/g, " ").trim().slice(0, 1500),
      closing_at: r[C.close] ? torontoToIso(r[C.close]) : null,
      notice_url: noticeUrl(ref),
      posted_at: /^\d{4}-\d{2}-\d{2}$/.test(r[C.pub] ?? "") ? r[C.pub] : null,
      status: (r[C.status] || "Open").trim().toLowerCase(),
    });
  }
  return [...out.values()];
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Region rule: the delivery region includes one of the provinces, or is national. */
export function inRegion(t: Pick<Tender, "regions">, provinces: string[]): boolean {
  return provinces.length === 0 || t.regions.includes("CA") || t.regions.some((r) => provinces.includes(r));
}

/**
 * Keyword rule (candidates only, so it leans wide; the relevance check narrows it): a keyword
 * hits when each of its words starts a word somewhere in the title, category or description,
 * so "snow removal" also finds "removal of snow".
 */
export function keywordHit(t: Pick<Tender, "title" | "category"> & { description?: string }, keywords: string[]): boolean {
  const text = fold(`${t.title} ${t.category} ${t.description ?? ""}`);
  return keywords.some((k) => {
    const words = fold(k).split(/\s+/).filter(Boolean);
    return words.length > 0 && words.every((w) => new RegExp(`(^|[^\\p{L}\\p{N}])${esc(w)}`, "u").test(text));
  });
}

const NOT_BIDDABLE = /\b(request for information|advance contract award notice|directed contract|non-competitive)\b/i;

/** Requests for information and advance contract award notices are not contracts you can bid on. */
export function isBiddable(t: Pick<Tender, "notice_type" | "procurement_method" | "title">): boolean {
  if (NOT_BIDDABLE.test(`${t.notice_type ?? ""} | ${t.procurement_method ?? ""}`)) return false;
  return !/\b(RFI|ACAN)\b|request for information|advance contract award notice/i.test(t.title);
}

/** Candidates for the relevance check: biddable, in region and a keyword hit. */
export function isCandidate(t: Tender, p: Prefs): boolean {
  return isBiddable(t) && inRegion(t, p.provinces) && keywordHit(t, p.keywords);
}

/** The delivery region as CanadaBuys wrote it ("Saskatchewan, Manitoba"). */
export function regionLabel(t: Pick<Tender, "region_text" | "regions">): string {
  return t.region_text || (t.regions.includes("CA") ? "Region not stated" : "Outside Canada");
}

/** A tender closing further out than this is usually a long-term standing offer. */
export const LONG_TERM_DAYS = 120;

/** Lower-case letters and digits only, to compare solicitation numbers written differently. */
export const normSol = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** YYYY-MM-DD of a UTC instant in Toronto. */
export function torontoDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
}
