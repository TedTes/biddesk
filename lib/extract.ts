import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { TenderExtraction } from "./types";

const SYSTEM = `You are a senior bid manager who prepares Canadian public-sector bids for small businesses.
You read solicitation documents and produce a precise bid brief. Accuracy matters more than completeness:
a requirement you invent can get a client's bid rejected.

Rules:
- Use only what the documents say. Never add requirements from general knowledge.
- Every requirement, eligibility check and trap must cite a source: the DOCUMENT name and PAGE number from the headers, and a short quote copied character for character from that page (5 to 30 words). Do not paraphrase inside the quote.
- List every mandatory criterion and every rated criterion with its own label (M1, MT2, R3, etc.) and maximum points.
- Include forms, certifications, security and insurance requirements, and file and submission rules as requirements.
- "files_to_send" groups what the bidder submits into the separate files or envelopes the tender asks for.
- "traps" are specific, document-based ways this bid could be rejected or disqualified (late, wrong format, prices in the technical bid, expired certificates, missing appendices, file size limits, etc.).
- "eligibility_checks" are 3 to 5 yes/no tests a small business owner can answer quickly to decide whether to bid.
- Dates as YYYY-MM-DD. If the question deadline is a rule (e.g. five business days before closing), compute the date, skipping weekends.
- Eligibility risk: "blocker" only when the tender clearly excludes the bidder whatever they do. Anything that depends on the bidder's own situation (clearance, certificates, insurance, experience) is "check", even if it is hard or slow to get.
- "verdict_short" is the whole decision in 12 words or fewer: "Go", "Check" or "No", then the one condition that matters most. Never longer than 12 words.
- Write plainly for a busy owner. No legal boilerplate.`;

export function hasApiKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function extractTender(documentsText: string, noticeText?: string): Promise<TenderExtraction> {
  const client = new Anthropic();
  // MODEL_EXTRACT picks the pack model; ANTHROPIC_MODEL is the older name, still read.
  const model = process.env.MODEL_EXTRACT || process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
  const intro = noticeText
    ? `Tender notice page (context only, cite the documents below where possible):\n${noticeText}\n\n`
    : "";
  const msg = await client.messages.parse({
    model,
    max_tokens: 20000,
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `${intro}Solicitation documents, page by page:\n${documentsText}\n\nProduce the bid brief.`,
      },
    ],
    output_config: { format: zodOutputFormat(TenderExtraction) },
  });
  if (!msg.parsed_output) {
    throw new Error(`The model did not return a usable brief (stop reason: ${msg.stop_reason ?? "unknown"})`);
  }
  return msg.parsed_output;
}
