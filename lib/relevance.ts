import { createHash } from "crypto";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import * as z from "zod/v4";
import { getVerdicts, saveVerdicts, type Verdict } from "./tenderStore";
import { PROVINCES, type Prefs, type Tender } from "./tenders";

/** Model for the relevance check (cheap and fast); set MODEL_CLASSIFY to change it. */
export const classifyModel = () => process.env.MODEL_CLASSIFY || "claude-haiku-5-5";

/** Bump when the prompt changes, so verdicts written under the old prompt are checked again. */
const PROMPT_VERSION = 3;

/** One cache key per profile: same keywords and provinces, in any order or case, share verdicts. */
export function profileKey(p: Prefs): string {
  const norm = {
    v: PROMPT_VERSION,
    k: [...new Set(p.keywords.map((k) => k.trim().toLowerCase()).filter(Boolean))].sort(),
    p: [...new Set(p.provinces)].sort(),
  };
  return createHash("sha256").update(JSON.stringify(norm)).digest("hex").slice(0, 16);
}

const Result = z.object({
  results: z.array(
    z.object({
      id: z.string().describe("The tender id exactly as given"),
      fit: z.enum(["yes", "near", "no"]).describe("yes = they would bid; near = borderline; no = not their work"),
      reason: z.string().describe("Under 10 words. Only facts stated in the tender text."),
    }),
  ),
});

const SYSTEM = `You screen Canadian government tenders for a small business.
For each tender, decide whether a business doing the stated trade in the stated provinces would realistically bid on it as the prime contractor.
- "yes": the work is the kind of work this trade does, even if it is named differently (e.g. "housekeeping" for a janitorial business). When the work is clearly theirs, say yes.
- "near": borderline. Only part of the work is the trade, it is a neighbouring specialty, or they would need a partner to bid.
- "no": it only shares a word with the trade (e.g. "training" for a first-aid trainer, but the tender buys flight simulators), needs a different line of business, or is for goods the trade does not supply.
Location has already been checked: every tender is delivered in the business's provinces or nationally. Do not mark a tender down for its location.
Base the decision on the description as well as the title.
For every tender give a reason under 10 words that states only facts from the tender text (what is bought, the work involved). Don't guess who the service is for, where it is, or anything the text doesn't say.`;

const BATCH = 20;
const PARALLEL = 4;

const provinceNames = (codes: string[]) =>
  codes.length ? codes.map((c) => PROVINCES.find(([k]) => k === c)?.[1] ?? c).join(", ") : "anywhere in Canada";

/** Under 10 words, whatever the model returns. */
export function shortReason(s: string): string {
  const w = s.trim().replace(/[.\s]+$/, "").split(/\s+/);
  return w.length <= 9 ? w.join(" ") : `${w.slice(0, 9).join(" ").replace(/[,;:]$/, "")}…`;
}

async function classifyBatch(client: Anthropic, p: Prefs, ts: Tender[]): Promise<Map<string, Verdict>> {
  const items = ts.map((t, i) => ({
    id: String(i),
    title: t.title,
    category: t.category ?? "",
    buyer: t.buyer,
    description: (t.description ?? "").slice(0, 1500) || "(no description given)",
  }));
  const msg = await client.messages.parse({
    model: classifyModel(),
    max_tokens: 4000,
    output_config: { effort: "medium", format: zodOutputFormat(Result) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `Trade: ${p.keywords.join(", ")}\nProvinces: ${provinceNames(p.provinces)}\n\nWould a business doing this trade in these provinces realistically bid on each tender? Each tender has its title, category, buyer and description.\n\n${JSON.stringify(items)}`,
      },
    ],
  });
  const out = new Map<string, Verdict>();
  if (msg.stop_reason === "refusal" || !msg.parsed_output) return out;
  for (const r of msg.parsed_output.results) {
    const t = ts[Number(r.id)];
    if (t) out.set(t.solicitation_number, { relevant: r.fit === "yes", near: r.fit === "near", reason: shortReason(r.reason) });
  }
  return out;
}

/**
 * Verdicts for the candidates: cached ones from the database, the rest from Claude (in
 * batches, cached afterwards). If Claude can't be reached, `failed` is true and the
 * unchecked candidates have no verdict.
 */
export async function verdictsFor(p: Prefs, candidates: Tender[]): Promise<{ verdicts: Map<string, Verdict>; failed: boolean }> {
  const key = profileKey(p);
  const verdicts = await getVerdicts(key, candidates.map((t) => t.solicitation_number));
  const todo = candidates.filter((t) => !verdicts.has(t.solicitation_number));
  if (todo.length === 0) return { verdicts, failed: false };
  if (!process.env.ANTHROPIC_API_KEY) return { verdicts, failed: true };

  const client = new Anthropic();
  const batches: Tender[][] = [];
  for (let i = 0; i < todo.length; i += BATCH) batches.push(todo.slice(i, i + BATCH));
  let failed = false;
  const fresh = new Map<string, Verdict>();
  for (let i = 0; i < batches.length; i += PARALLEL) {
    const results = await Promise.allSettled(batches.slice(i, i + PARALLEL).map((b) => classifyBatch(client, p, b)));
    for (const r of results) {
      if (r.status === "fulfilled") for (const [k, v] of r.value) fresh.set(k, v);
      else {
        failed = true;
        console.error("Relevance check failed:", r.reason instanceof Error ? r.reason.message : r.reason);
      }
    }
  }
  await saveVerdicts(key, fresh);
  for (const [k, v] of fresh) verdicts.set(k, v);
  return { verdicts, failed };
}
