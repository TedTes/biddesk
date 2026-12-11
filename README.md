# BidDesk

Find Canadian government tenders that fit your trade and turn each one into a bid pack: whether you can bid, the requirements with page references, key dates, a checklist and the files to submit.

Live at [getbiddesk.ca](https://getbiddesk.ca).

## What it does

**Find bids.** Every morning BidDesk imports new federal tenders from the CanadaBuys open-data feed.
- Add your trade (e.g. "first aid", "snow removal") and provinces as chips. Claude checks each new tender against them and shows only the ones you would bid on, each with a one-line reason taken from the tender.
- With no chips, you see every open tender, newest first, 25 per page. You can sort by closing date instead. Tenders closing in under 3 business days are hidden behind a toggle.
- Each row shows "N days left · date" (red at 10 business days or fewer) and a "New" tag for today's tenders. One click puts a tender into My bids.

**Bid pack.** Paste a CanadaBuys link or upload the solicitation PDFs and get:
- **Can you bid?** 3 to 5 yes/no checks and a one-line verdict
- **Calendar to closing**: question deadline and submit-a-day-early, working back from today; download it as a calendar file (.ics)
- **What you send**: the separate files the tender asks for, and what goes in each
- **Bids that get thrown out**: disqualification traps specific to the tender
- **Requirement checklist**: every mandatory and rated criterion, each with its page and a quote from the source
- **Excel checklist** download with Done/Owner columns
- **Final check**: upload the finished bid files to find missing files, files over the size limit, wrong file types, prices in the wrong file, and mandatory criteria that were never referenced

**My bids and Archive.** Open packs sorted by closing date, each with its status (Ready to bid / Needs checking / Can't bid). Closed bids move to the Archive.

**Share links.** Share a read-only pack with a teammate or a prospect. Each link can carry a name (e.g. "Jane at Acme"). The pack page then shows who opened it, how often, when and roughly where. No IP addresses are stored, and signed-in users and bots are not counted.

## Run it

```bash
npm install
cp .env.example .env.local      # fill in the keys you need (see below)
npm run dev                      # http://localhost:3000
```

| Variable | Needed for |
|---|---|
| `ANTHROPIC_API_KEY` | bid packs and the Find bids relevance check; without it the app runs but analysis is off |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | sign-in (required) |
| `DATABASE_URL` | Postgres; without it data goes to JSON files in `data/` |
| `CRON_SECRET` | protects the daily tender import |
| `MODEL_EXTRACT`, `MODEL_CLASSIFY` | optional model overrides (defaults: `claude-sonnet-5-5`, `claude-haiku-5-5`) |
| `ALLOWED_EMAILS` | optional second check on who gets into `/app` |

To load tenders locally, call the import once with every open tender:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/cron/tenders?feed=open"
```

## Routes

| Path | Who | What |
|---|---|---|
| `/` | public | static landing page (`public/landing.html`) |
| `/privacy` | public | privacy page |
| `/sample` | public | redirects to a real shared pack |
| `/p/<share_token>` | public | one pack, read-only, with a calendar file at `/p/<token>/calendar.ics` |
| `/sign-in`, `/sign-up` | public | Clerk sign-in |
| `/app/find` | signed in | Find bids |
| `/app`, `/app/archive` | signed in | My bids (open) and Archive (closed), plus the new-pack form |
| `/pack/<id>`, `/check/<id>` | signed in | full pack with share links, and final check |
| `/api/analyze`, `/api/check`, `/api/export/<id>`, `/api/prefs`, `/api/share-refs` | signed in | 401 signed out, 403 if not allowed |
| `/api/views` | public | share-link view beacon (always 204) |
| `/api/cron/tenders` | cron | daily import, needs `Authorization: Bearer $CRON_SECRET` |

## Daily import

`vercel.json` runs `/api/cron/tenders` at 11:00 UTC every day. The import:
1. downloads today's new-tender CSV from CanadaBuys and upserts it by solicitation number;
2. closes tenders past their closing time;
3. checks the new tenders against every saved trade profile with Claude (`lib/relevance.ts`), so Find bids is ready in the morning. Results are cached per profile;
4. deletes share-link views older than 12 months.

`?feed=open` loads every open tender instead (a one-off backfill).

## Auth

App code never imports an auth SDK. It uses `lib/auth`:

- `lib/auth/policy.ts`: which routes need sign-in, sign-in URLs, and the `ALLOWED_EMAILS` check (works with any provider)
- `lib/auth/types.ts`: the provider contract (`ServerAuthProvider`, `AuthUI`)
- `lib/auth/server.ts`, `lib/auth/ui.ts`: pick the active provider
- `lib/auth/providers/clerk/`: the Clerk implementation, including the account menu (with its Privacy link). It is the only place `@clerk/*` is imported, and a test enforces this.

To switch provider, add `lib/auth/providers/<name>/` implementing both interfaces and change the one line in `server.ts` and `ui.ts`.

## Storage

With `DATABASE_URL` (or `POSTGRES_URL`) set, data goes to Postgres (Neon). Tables are created on first use:

| Table | Holds |
|---|---|
| `packs` | bid packs (`id, share_token, created_at, data jsonb`) |
| `tenders` | the CanadaBuys feed |
| `user_prefs` | each user's trades and provinces |
| `tender_relevance` | Claude's verdict per tender and profile |
| `share_refs`, `share_views` | named share links and their views (kept 12 months) |

Without a database, everything is stored as JSON files in `data/` (local dev and tests).
To copy local packs into the database: `DATABASE_URL=... npx tsx scripts/import-packs.mts`.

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
public/landing.html             landing page served at /
middleware.ts                   applies lib/auth/policy through the active provider
lib/auth/                       auth contract, policy, and providers (Clerk)
app/(admin)/app/find/           Find bids
app/(admin)/app/page.tsx        My bids + new-pack form
app/(admin)/app/archive/        closed bids
app/(admin)/pack/[id]/          the bid pack (admin view, share links)
app/(admin)/check/[id]/         final package check
app/(public)/p/[token]/         shared read-only pack + calendar.ics
app/(public)/privacy/           privacy page
app/api/analyze/route.ts        fetch or read PDFs -> Claude -> verify -> save
app/api/check/route.ts          final check
app/api/export/[id]/route.ts    Excel checklist
app/api/prefs/route.ts          save Find bids trades and provinces
app/api/cron/tenders/route.ts   daily CanadaBuys import
app/api/share-refs, api/views   named share links and view tracking
components/PackView.tsx         the pack, in admin or public mode
components/FindRows.tsx         Find bids rows
components/PackRows.tsx         My bids / Archive rows
components/ProfileChips.tsx     trade and province chips
components/ShareLinks.tsx       "Who opened your link" panel
lib/store.ts                    packs: Postgres or JSON files
lib/tenders.ts                  CanadaBuys CSV parsing and filters
lib/tenderStore.ts              tenders, preferences, verdicts
lib/relevance.ts                Claude relevance check for Find bids
lib/shareViews.ts, shareStore.ts  share-link refs, bot filter, view stats
lib/canadabuys.ts               notice page + document download
lib/pdf.ts                      page-by-page PDF text (unpdf)
lib/extract.ts                  Claude call with a structured output schema
lib/types.ts                    the schema (edit here to change what is extracted)
lib/verify.ts                   citation checking
lib/calendar.ts, status.ts      business-day calendar, days left, pack status
lib/ics.ts                      calendar file export
lib/checker.ts                  final package rules
```

## Tests

```bash
npm test          # unit tests + analyze route with a mocked model
npm run typecheck
```

## Known limits

- Find bids covers federal tenders from CanadaBuys only. Tenders from elsewhere can still be pasted as a link or uploaded as PDFs.
- PDFs only. Word (.docx) solicitations are skipped with a note; convert them to PDF for now.
- Scanned PDFs (images) are flagged but not OCR'd.
- Some tenders (e.g. TBIPS, SAP Business Network) send documents only to invited suppliers; the link returns just the notice text. Upload the documents instead.
- Every allowed user sees every pack; there are no per-user or per-team packs yet.
- Anyone with a share link can view that pack. There is no way to revoke a link yet short of deleting the row.

## Next steps

1. Run the accuracy test on 10 real tenders; tune the prompt in `lib/extract.ts`.
2. Packs per user or per team.
3. Revoke share links.
4. Provincial and municipal tender feeds.
5. Client profiles (certificates, résumés, past bids) and drafted answers per requirement.
