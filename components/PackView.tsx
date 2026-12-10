import Link from "next/link";
import type { ReactNode } from "react";
import { buildCalendar, label, todayToronto } from "@/lib/calendar";
import { closingInfo, packStatus, verdictKind } from "@/lib/status";
import type { Pack, VerifiedSource } from "@/lib/types";
import { verificationSummary } from "@/lib/verify";
import CopyShareLink from "./CopyShareLink";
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
  const byEmail = /e-?mail/i.test(t.submission_method);
  const nFiles = t.files_to_send.length;
  const verdict = t.verdict_short || t.verdict;
  // The next three dates still ahead (the plan starts today, so today counts).
  const next = cal.filter((s) => s.date >= today && !c.closed).slice(0, 3);
  const status = packStatus(t.eligibility_checks.map((x) => x.risk));
  const email = t.submission_method.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/)?.[0];
  const sendLine = [
    email ? `Email to ${email}` : t.submission_method,
    t.max_attachment_mb != null ? `max ${t.max_attachment_mb} MB` : null,
  ].filter(Boolean).join(" · ");
  // Everything else about sending, kept out of the way until asked for.
  const moreRules = [...(email && t.submission_method.trim() !== email ? [t.submission_method] : []), ...t.file_rules].filter(Boolean);

  const closingText = c.closed
    ? `Closed ${c.day}`
    : c.day
      ? `Closes ${c.day}${t.closing_time ? `, ${t.closing_time}` : ""} · ${c.days} day${c.days === 1 ? "" : "s"} left`
      : "Closing date unclear";

  const closeEl = <b className={c.closed ? undefined : "acc"}>{closingText}</b>;

  const svg = (d: ReactNode) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
  );

  const bar = (
    <div className="pb-top">
      <Link href={admin ? "/app" : "/"} className="iconbtn back" aria-label={admin ? "Back to bid packs" : "BidDesk home"}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M19 12H5M12 19l-7-7 7-7" />
        </svg>
      </Link>
      <div className="pb-title">
        <h1 title={t.title}>{t.title}</h1>
        <p>{[t.buyer, t.solicitation_number].filter(Boolean).join(" · ")}</p>
      </div>
      <div className="pb-actions">
        {shareToken && <CopyShareLink token={shareToken} />}
        {shareToken && cal.length > 0 && (
          <a className="iconbtn" href={`/p/${shareToken}/calendar.ics`} download aria-label="Add dates to my calendar" data-tip="Add dates to my calendar">
            {svg(<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18M12 13v5M9.5 15.5h5" /></>)}
          </a>
        )}
        {admin && (
          <a className="iconbtn" href={`/api/export/${pack.id}`} download aria-label="Download checklist (Excel)" data-tip="Download checklist (Excel)">
            {svg(<><path d="M12 3v12M7 10l5 5 5-5" /><path d="M5 21h14" /></>)}
          </a>
        )}
      </div>
      <p className="pb-close-m">{closeEl}</p>
    </div>
  );

  const overview = (
    <>
      {pack.notes.map((n, i) => (
        <div className="note" key={i}>{n}</div>
      ))}
      {verdict && (
        // Packs made before verdict_short existed show the full verdict instead.
        <p className={`verdict ${verdictKind(verdict, status.kind)}`}>{verdict}</p>
      )}
      {next.length > 0 && (
        <section className="nextsteps" aria-labelledby="nextsteps-h">
          <h2 id="nextsteps-h">Next steps</h2>
          <ol className="stagger">
            {next.map((s, i) => (
              <li key={i} className={s.key ? "key" : undefined}>
                <b>{s.date === today ? "Today" : `${label(s.date).weekday} ${label(s.date).day}`}</b>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
          {t.questions_rule && <p className="small mut">Questions: {t.questions_rule}</p>}
        </section>
      )}
      <div className="tabhead">
        <h2>Can you bid?</h2>
        {sum.total > 0 && (
          <span className="small okc">
            {sum.verified}/{sum.total} sources verified
          </span>
        )}
      </div>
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
      <p className="small mut foot">
        {t.summary}
        {(t.winner_short || t.term_short) && (
          <>
            {" "}
            <b className="ink">{[t.winner_short || t.selection_method, t.term_short].filter(Boolean).join(" · ")}.</b>
          </>
        )}
      </p>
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
      {sendLine && <p className="sendline foot">{sendLine}</p>}
      {moreRules.length > 0 && (
        <details className="rules">
          <summary>More rules ({moreRules.length})</summary>
          <ul>{moreRules.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </details>
      )}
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

  return (
    <PackTabs
        bar={bar}
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "requirements", label: "Requirements", count: t.requirements.length },
          { id: "send", label: "What to send", count: nFiles },
          { id: "traps", label: "Traps", count: t.traps.length },
        ]}
        panels={[overview, requirements, send, traps]}
      aside={closeEl}
    />
  );
}
