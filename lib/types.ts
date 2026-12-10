import * as z from "zod/v4";

/** Where in the tender documents a fact was found. */
export const Source = z.object({
  document: z.string().describe("File name of the document, exactly as given in the DOCUMENT header"),
  page: z.number().int().describe("Page number from the PAGE header where the quote appears"),
  quote: z
    .string()
    .describe("A short verbatim quote (5 to 30 words) copied exactly from that page that supports the item"),
});

export const Requirement = z.object({
  id: z.string().describe("The tender's own label if it has one (e.g. M1, R2, MT3); otherwise a short label you create that always contains a hyphen, such as FORM-1 or INS-1"),
  title: z.string().describe("Plain-language name of the requirement, under 8 words"),
  what_to_provide: z.string().describe("Exactly what the bidder must submit or demonstrate, in plain language"),
  when: z.enum(["at_closing", "on_request", "after_award", "unclear"]),
  kind: z.enum(["mandatory", "rated", "certification", "conditional"]),
  points: z.number().nullable().describe("Maximum points for rated criteria, otherwise null"),
  source: Source,
});

export const EligibilityCheck = z.object({
  label: z.string().describe("Yes/no question a small business owner can answer, e.g. 'Your course is certified'"),
  detail: z.string().describe("One sentence of what exactly is needed"),
  risk: z.enum(["ok", "check", "blocker"]).describe("ok = routine, any qualified bidder meets it. check = depends on the bidder's own situation or takes time to get (security clearance, certificates, insurance, experience, registrations). blocker = only when the tender clearly excludes the bidder whatever they do, e.g. a set-aside they cannot belong to or a condition no one could meet before closing"),
  source: Source,
});

export const Trap = z.object({
  title: z.string().describe("A specific mistake that would get the bid rejected, under 12 words"),
  detail: z.string(),
  source: Source,
});

export const FileToSend = z.object({
  name: z.string().describe("e.g. 'Technical bid', 'Financial bid', 'Certifications'"),
  is_financial: z.boolean(),
  contents: z.array(z.string()),
});

export const TenderExtraction = z.object({
  title: z.string(),
  buyer: z.string(),
  solicitation_number: z.string().nullable(),
  summary: z.string().describe("Two plain sentences: what the buyer wants and who it suits"),
  closing_date: z.string().nullable().describe("YYYY-MM-DD"),
  closing_time: z.string().nullable().describe("e.g. '14:00 EST'"),
  questions_deadline: z.string().nullable().describe("YYYY-MM-DD if stated or computable from the rule, else null"),
  questions_rule: z.string().nullable(),
  submission_method: z.string().describe("e.g. 'Email only to ...' or 'SAP Business Network'"),
  file_rules: z.array(z.string()).describe("Rules on file format, count, size, naming"),
  max_attachment_mb: z.number().nullable().describe("Maximum size per email or file in MB if stated"),
  selection_method: z.string().describe("How the winner is chosen"),
  winner_short: z.string().describe("How the winner is chosen in at most 6 words, e.g. 'Lowest compliant price per stream'"),
  volume_short: z.string().describe("Size of the work in at most 8 words, e.g. 'Up to 18 courses a year'; or the contract value if stated"),
  term_short: z.string().describe("Contract length in at most 6 words, e.g. '1 year + two 1-year options'"),
  contract_term: z.string(),
  estimated_volume: z.string().nullable(),
  security: z.string().nullable(),
  insurance: z.string().nullable(),
  eligibility_checks: z.array(EligibilityCheck),
  requirements: z.array(Requirement),
  files_to_send: z.array(FileToSend),
  traps: z.array(Trap),
  verdict: z.string().describe("One short line: who should bid and the main condition, e.g. 'Go, if you can clear security in time'"),
  verdict_short: z.string().describe("At most 12 words. Starts with 'Go', 'Check' or 'No', then the single biggest condition, e.g. 'Go, if you can get DOS clearance in time'"),
});

export type TenderExtraction = z.infer<typeof TenderExtraction>;
export type SourceT = z.infer<typeof Source>;

export type Verification = "verified" | "approximate" | "not_found" | "sample";

export interface VerifiedSource extends SourceT {
  status: Verification;
  /** Page where the quote was actually found, if different from the cited page. */
  found_page?: number;
}

export interface PageText {
  document: string;
  page: number;
  text: string;
}

export interface Pack {
  id: string;
  created_at: string;
  input: { url?: string; documents: string[] };
  sample: boolean;
  notes: string[];
  tender: TenderExtraction;
  /** verification keyed by path, e.g. "requirements.0" */
  verification: Record<string, VerifiedSource>;
}
