# BidDesk MVP

Paste a CanadaBuys tender link (or upload the solicitation PDFs) and get a bid pack:

- **Can you bid?** 3 to 5 yes/no checks and a one-line verdict
- **Calendar to closing**: question deadline, submit-a-day-early, working back from today
- **What you send**: the separate files the tender asks for, and what goes in each
- **Bids that get thrown out**: tender-specific disqualification traps
- **Requirement checklist**: every mandatory and rated criterion, each with its page and a quote from the source
- **Excel checklist** download with Done/Owner columns
- **Final check**: upload the finished bid files; flags missing files, size limits, bad file types, prices in the wrong file, and mandatory criteria never referenced

## Run it

```bash
npm install
cp .env.example .env.local      # then put your key in ANTHROPIC_API_KEY
npm run dev                      # http://localhost:3000
```

Without a key the app still runs: open **Sample pack** (first aid training tender) and the final check.

## How accuracy is handled

The model must cite every requirement, check and trap with a document name, page number and a short verbatim quote.
After extraction, `lib/verify.ts` searches the actual PDF text for each quote:

| Mark | Meaning |
|---|---|
| green: quote found | Quote is on the cited page (or elsewhere in the same document; the page is corrected) |
| amber: close match | 90%+ of the quote's words are on the cited page |
| red: check by hand | Quote not found. Treat the item as unconfirmed |

The pack header shows how many citations were confirmed. **Always read the original documents before a client submits.**

## Testing accuracy on real tenders

Before selling, run 5 to 10 real tenders and check every item by hand:

```bash
ANTHROPIC_API_KEY=sk-... npx tsx scripts/analyze.mts ~/Downloads/rfp.pdf ~/Downloads/annex.pdf
```

It prints the citation score and lists quotes that were not found, then saves the pack (open `/pack/<id>`).

## Project layout

```
app/page.tsx                 input form + recent packs
app/pack/[id]/page.tsx       the bid pack
app/check/[id]/              final package check
app/api/analyze/route.ts     fetch or read PDFs -> Claude -> verify -> save
app/api/check/route.ts       final check
app/api/export/[id]/route.ts Excel checklist
lib/canadabuys.ts            notice page + document download
lib/pdf.ts                   page-by-page PDF text (unpdf)
lib/extract.ts               Claude call with a structured output schema
lib/types.ts                 the schema (edit here to change what is extracted)
lib/verify.ts                citation checking
lib/calendar.ts              business-day calendar
lib/checker.ts               final package rules
data/sample-pack.json        sample pack shown without a key
```

## Tests

```bash
npm test          # unit tests + analyze route with a mocked model
npm run typecheck
```

## Known limits

- PDFs only. Word (.docx) solicitations are skipped with a note; convert them to PDF for now.
- Scanned PDFs (images) are flagged but not OCR'd.
- Some tenders (e.g. TBIPS, SAP Business Network) send documents only to invited suppliers; the link will return just the notice text. Upload the documents instead.
- Packs are saved as JSON files in `data/packs`. On Vercel the file system is temporary: set `DATA_DIR=/tmp/packs` for a demo, or move storage to Postgres before real use.
- No login. Do not deploy publicly with client documents until auth is added.
- The sample pack was written by hand from a summary of the first-aid tender; its sources are marked "Sample" and are not verified quotes.

## Next steps

1. Run the accuracy test on 10 real tenders; tune the prompt in `lib/extract.ts`.
2. Client profiles (certificates, résumés, past bids) and drafted answers per requirement.
3. Daily CanadaBuys open-data feed matched to client profiles.
4. Auth + Postgres.
