import Link from "next/link";
import { buildCalendar, label, todayToronto } from "@/lib/calendar";
import { closingInfo } from "@/lib/status";
import type { Pack, VerifiedSource } from "@/lib/types";
import { verificationSummary } from "@/lib/verify";
import CopyShareLink from "./CopyShareLink";
import CountUp from "./CountUp";
import PackTabs from "./PackTabs";

const WHEN: Record<string, string> = { at_closing: "With the bid", on_request: "Before award", after_award: "After award", unclear: "Check tender" };
const STATUS: Record<string, string> = { verified: "Quote found in the tender", approximate: "Close match in the tender", not_found: "Not found: check by hand", sample: "Sample data, not checked" };
const ICON: Record<string, string> = { ok: "✓", check: "!", blocker: "✕" };
const TOP_TRAPS = 5;

const pageOf = (v?: VerifiedSource) => (v ? `p. ${v.found_page ?? v.page}` : "");

/** The verbatim quote behind an item, shown when its row is expanded. */
function Quote({ v }: { v?: VerifiedSource }) {
  if (!v) return null;
  return (
    <div className="quote">
      {v.quote && <blockquote>“{v.quote}”</blockquote>}
      <span className={`st st-${v.status}`}>
        {STATUS[v.status]} · {v.document}, {pageOf(v)}
      </span>
    </div>
  );
}

/**
 * The bid pack. "admin" adds the checklist download, the final check and the share link;
 * "public" (share links) is read-only, with no links into the app.
 */
export default function PackView({ pack, mode, shareToken }: { pack: Pack; mode: "admin" | "public"; shareToken?: string | null }) {
  const t = pack.tender;
  const v = pack.verification;
  const today = todayToronto();
  const cal = buildCalendar(today, t.closing_date, t.questions_deadline);
  const sum = verificationSummary(v);
  const c = closingInfo(t.closing_date, today);
  const admin = mode === "admin";
  // The card follows the verdict line itself, so a "Go, if…" verdict is never shown in red.
  const blocked = /^\s*(no\b|not\b|don.?t|skip|avoid)/i.test(t.verdict);
  const byEmail = /e-?mail/i.test(t.submission_method);
  const nFiles = t.files_to_send.length;

  const closingText = c.closed
    ? `Closed ${c.day}`
    : c.day
      ? `Closes ${c.day}, ${c.days} day${c.days === 1 ? "" : "s"} left`
      : "Closing date unclear";

  const download = (cls: string) =>
    admin ? (
      <a className={`btn ${cls}`} href={`/api/export/${pack.id}`}>Download checklist</a>
    ) : null;

  const bar = (
    <div className="pb-top">
      <Link href={admin ? "/app" : "/"} className="iconbtn back" aria-label={admin ? "Back to bid packs" : "BidDesk home"}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M19 12H5M12 19l-7-7 7-7" />
        </svg>
      </Link>
      <div className="pb-title">
        <h1 title={t.title}>{t.title}</h1>
        <p>
          {[t.buyer, t.solicitation_number].filter(Boolean).join(" · ")}
          {" · "}
          <b className={c.closed ? undefined : "acc"}>{closingText}</b>
        </p>
      </div>
      <div className="pb-actions">
        {shareToken && <CopyShareLink token={shareToken} />}
        {download("dl-top")}
      </div>
    </div>
  );

  const overview = (
    <>
      {pack.notes.map((n, i) => (
        <div className="note" key={i}>{n}</div>
      ))}
      <div className="ov-top stagger">
        <div className={`card verdict${blocked ? " no" : ""}`}>
          <span className="lbl">Verdict</span>
          <p className="vline">{t.verdict}</p>
          <p className="vsub">{[t.winner_short || t.selection_method, t.term_short].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="card closes">
          <span className="lbl mut">Closes</span>
          <p className="cdate">{c.day ?? "Unclear"}</p>
          <p className="mut small">
            {[t.closing_time, c.closed ? "closed" : c.days != null ? `${c.days} business day${c.days === 1 ? "" : "s"} left` : null].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      <div className="stats stagger">
        <div className="card"><b><CountUp to={t.requirements.length} /></b><span>requirements</span></div>
        <div className="card"><b><CountUp to={t.traps.length} /></b><span>ways to be rejected</span></div>
        <div className="card"><b><CountUp to={nFiles} /></b><span>files to send</span></div>
        <div className="card"><b><CountUp to={sum.verified} />/{sum.total}</b><span>sources verified</span></div>
      </div>

      <h2>Can you bid?</h2>
      <div className="lrows stagger">
        {t.eligibility_checks.map((x, i) => {
          const src = v[`eligibility_checks.${i}`];
          return (
            <details className="lrow" key={i}>
              <summary>
                <span className={`ic ${x.risk}`} aria-label={x.risk === "ok" ? "OK" : x.risk === "check" ? "Check" : "Blocker"}>{ICON[x.risk]}</span>
                <span className="lr-text">{x.label}</span>
                <span className="pref">{pageOf(src)}</span>
              </summary>
              <div className="lr-more">
                <p>{x.detail}</p>
                <Quote v={src} />
              </div>
            </details>
          );
        })}
      </div>
      <p className="small mut foot">{t.summary}</p>
    </>
  );

  const requirements = (
    <>
      <div className="tabhead">
        <h2>{t.requirements.length} requirements</h2>
        {sum.total > 0 && (
          <span className="small okc">
            {sum.verified} of {sum.total} sources found in the tender
          </span>
        )}
      </div>
      <div className="rtable stagger">
        <div className="rt-head" aria-hidden="true">
          <span>ID</span><span>Task</span><span>When</span><span>Page</span>
        </div>
        {t.requirements.map((r, i) => {
          const src = v[`requirements.${i}`];
          return (
            <details className="rt-row" key={i}>
              <summary>
                <span className="rt-id">{r.id}</span>
                <span className="rt-task">
                  {r.title}
                  {r.kind !== "mandatory" && <span className={`tag t-${r.kind}`}>{r.kind}{r.points != null ? ` · ${r.points} pts` : ""}</span>}
                </span>
                <span className="rt-when">{WHEN[r.when]}</span>
                <span className="pref">{pageOf(src)}</span>
              </summary>
              <div className="rt-more">
                <p><b>Provide:</b> {r.what_to_provide}</p>
                <Quote v={src} />
              </div>
            </details>
          );
        })}
      </div>
      {(t.security || t.insurance) && (
        <div className="extra">
          {t.security && <div className="card"><span className="lbl mut">Security</span><p>{t.security}</p></div>}
          {t.insurance && <div className="card"><span className="lbl mut">Insurance</span><p>{t.insurance}</p></div>}
        </div>
      )}
      <p className="small mut foot">
        Generated from {pack.input.documents.join(", ") || "the notice page"}. Always check the original documents before submitting.
      </p>
    </>
  );

  const send = (
    <>
      <div className="tabhead">
        <h2>Send {nFiles} separate {nFiles === 1 ? "PDF" : "PDFs"}{byEmail ? " by email" : ""}</h2>
        {admin && <Link href={`/check/${pack.id}`} className="small">Check your finished files →</Link>}
      </div>
      <div className="files stagger">
        {t.files_to_send.map((f, i) => (
          <div className="card file" key={i}>
            <span className="ftag">PDF {i + 1}{f.is_financial ? " · prices only here" : ""}</span>
            <h3>{f.name}</h3>
            <ul>{f.contents.map((x, j) => <li key={j}>{x}</li>)}</ul>
          </div>
        ))}
      </div>
      <p className="small mut foot">{[t.submission_method, ...t.file_rules].filter(Boolean).join(" · ")}</p>
    </>
  );

  const trapRow = (x: Pack["tender"]["traps"][number], i: number) => {
    const src = v[`traps.${i}`];
    return (
      <details className="lrow" key={i}>
        <summary>
          <span className="x" aria-hidden="true">✕</span>
          <span className="lr-text">{x.title}</span>
          <span className="pref">{pageOf(src)}</span>
        </summary>
        <div className="lr-more">
          <p>{x.detail}</p>
          <Quote v={src} />
        </div>
      </details>
    );
  };

  const traps = (
    <>
      <h2>{t.traps.length > TOP_TRAPS ? `Top ${TOP_TRAPS} ways this bid gets thrown out` : "Ways this bid gets thrown out"}</h2>
      <div className="lrows stagger">{t.traps.slice(0, TOP_TRAPS).map(trapRow)}</div>
      {t.traps.length > TOP_TRAPS && (
        <details className="more">
          <summary className="btn ghost">Show all {t.traps.length}</summary>
          <div className="lrows stagger">{t.traps.slice(TOP_TRAPS).map((x, i) => trapRow(x, i + TOP_TRAPS))}</div>
        </details>
      )}
    </>
  );

  const calendar = (
    <>
      <h2>Calendar to closing</h2>
      {cal.length === 0 ? (
        <p className="mut">The closing date is not clear in the tender. Check the notice.</p>
      ) : (
        <ol className="strip stagger">
          {cal.map((s, i) => {
            const l = label(s.date);
            return (
              <li className={`step${s.key ? " key" : ""}`} key={i}>
                <b>{l.day}</b>
                <span className="wd">{l.weekday}</span>
                <p>{s.text}</p>
              </li>
            );
          })}
        </ol>
      )}
      {t.questions_rule && <p className="small mut foot">Questions: {t.questions_rule}</p>}
    </>
  );

  return (
    <>
      <PackTabs
        bar={bar}
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "requirements", label: "Requirements", count: t.requirements.length },
          { id: "send", label: "What to send", count: nFiles },
          { id: "traps", label: "Traps", count: t.traps.length },
          { id: "calendar", label: "Calendar", count: cal.length },
        ]}
        panels={[overview, requirements, send, traps, calendar]}
      />
      {download("dl-fixed")}
    </>
  );
}
