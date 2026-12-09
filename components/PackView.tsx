import Link from "next/link";
import { buildCalendar, label, todayToronto } from "@/lib/calendar";
import type { Pack, VerifiedSource } from "@/lib/types";
import { verificationSummary } from "@/lib/verify";
import CopyShareLink from "./CopyShareLink";

const WHEN: Record<string, string> = { at_closing: "With the bid", on_request: "On request", after_award: "After award", unclear: "Check tender" };
const STATUS: Record<string, string> = { verified: "Quote found in source", approximate: "Close match in source", not_found: "Not found: check by hand", sample: "Sample data, not checked" };
const ICON: Record<string, string> = { ok: "✓", check: "!", blocker: "✕" };

function Src({ v }: { v?: VerifiedSource }) {
  if (!v) return null;
  const page = v.found_page ?? v.page;
  return (
    <details className="src">
      <summary>
        <span className={`st-${v.status}`}>●</span> {v.status === "sample" ? "Sample" : `${v.document}, p. ${page}`}
      </summary>
      <div>{STATUS[v.status]}</div>
      {v.quote && <blockquote>“{v.quote}”</blockquote>}
    </details>
  );
}

/**
 * The bid pack. "admin" adds the Excel download, final check and share link;
 * "public" (share links and the demo) is read-only with no links into the app.
 */
export default function PackView({ pack, mode, shareToken }: { pack: Pack; mode: "admin" | "public"; shareToken?: string | null }) {
  const t = pack.tender;
  const v = pack.verification;
  const today = todayToronto();
  const cal = buildCalendar(today, t.closing_date, t.questions_deadline);
  const sum = verificationSummary(v);
  const closing = t.closing_date ? label(t.closing_date) : null;

  return (
    <main>
      <section className="band">
        <div className="wrap">
          {pack.notes.map((n, i) => (
            <div className="note" key={i}>{n}</div>
          ))}
          <div className="mut small" style={{ marginBottom: 6 }}>
            {t.buyer}
            {t.solicitation_number ? ` · ${t.solicitation_number}` : ""}
          </div>
          <h1>{t.title}</h1>
          <p className="mut" style={{ maxWidth: 720, marginTop: 10 }}>{t.summary}</p>
          <p className="small" style={{ maxWidth: 720, margin: "8px 0 0" }}><b>Submit:</b> {t.submission_method}</p>
          <div className="big">
            <div><b>{t.winner_short || t.selection_method}</b><span>how the winner is picked</span></div>
            <div><b>{t.volume_short || t.estimated_volume || "Volume not stated"}</b><span>{t.term_short || t.contract_term}</span></div>
            <div className="r"><b>{closing ? `${closing.day}${t.closing_time ? ", " + t.closing_time : ""}` : "Date unclear"}</b><span>closing deadline</span></div>
          </div>
          <div className="row" style={{ marginTop: 18 }}>
            {mode === "admin" && (
              <>
                <a className="btn" href={`/api/export/${pack.id}`}>Download checklist (Excel)</a>
                <Link className="btn ghost" href={`/check/${pack.id}`}>Check finished bid files</Link>
                {shareToken && <CopyShareLink token={shareToken} />}
              </>
            )}
            {!pack.sample && (
              <span className="small mut">
                Sources: {sum.verified} of {sum.total} quotes found in the documents
                {sum.not_found ? `, ${sum.not_found} to check by hand` : ""}
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="band alt">
        <div className="wrap">
          <h2>Can you bid?</h2>
          <div className="checks">
            {t.eligibility_checks.map((c, i) => (
              <div className="chk" key={i}>
                <div className={`ic ${c.risk}`} aria-hidden="true">{ICON[c.risk]}</div>
                <div>
                  <b>{c.label}</b>
                  <span className="mut">{c.detail}</span>
                  <Src v={v[`eligibility_checks.${i}`]} />
                </div>
              </div>
            ))}
          </div>
          <p className="verdict"><b>{t.verdict}</b></p>
        </div>
      </section>

      {cal.length > 0 && (
        <section className="band">
          <div className="wrap">
            <h2>Calendar to closing</h2>
            <div className="cal">
              {cal.map((s, i) => {
                const l = label(s.date);
                return (
                  <div className={`day${s.key ? " key" : ""}`} key={i}>
                    <div className="d">{l.day}</div>
                    <div className="w">{l.weekday}</div>
                    <p>{s.text}</p>
                  </div>
                );
              })}
            </div>
            {t.questions_rule && <p className="small mut" style={{ marginTop: 10 }}>Questions: {t.questions_rule}</p>}
          </div>
        </section>
      )}

      <section className="band alt">
        <div className="wrap">
          <h2>What you send</h2>
          <div className="files">
            {t.files_to_send.map((f, i) => (
              <div className="file" key={i}>
                <div className="n">File {i + 1}{f.is_financial ? " · prices here only" : ""}</div>
                <h3>{f.name}</h3>
                <ul>{f.contents.map((c, j) => <li key={j}>{c}</li>)}</ul>
              </div>
            ))}
          </div>
          {t.file_rules.length > 0 && (
            <ul className="small mut" style={{ marginTop: 14 }}>{t.file_rules.map((r, i) => <li key={i}>{r}</li>)}</ul>
          )}
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2>Bids that get thrown out</h2>
          <div className="traps">
            {t.traps.map((x, i) => (
              <div className="trap" key={i}>
                <div>
                  {x.title}
                  <span>{x.detail}</span>
                  <Src v={v[`traps.${i}`]} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="band alt">
        <div className="wrap">
          <h2>Requirement checklist</h2>
          <div className="tbl">
            <table>
              <thead>
                <tr><th>ID</th><th>Requirement</th><th>What to provide</th><th>When</th><th>Type</th><th>Source</th></tr>
              </thead>
              <tbody>
                {t.requirements.map((r, i) => (
                  <tr key={i}>
                    <td><b>{r.id}</b></td>
                    <td>{r.title}</td>
                    <td>{r.what_to_provide}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{WHEN[r.when]}</td>
                    <td><span className={`tag t-${r.kind}`}>{r.kind}{r.points != null ? ` · ${r.points} pts` : ""}</span></td>
                    <td><Src v={v[`requirements.${i}`]} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(t.security || t.insurance) && (
            <div className="files" style={{ marginTop: 16 }}>
              {t.security && <div className="file"><div className="n">Security</div><p style={{ margin: 0 }}>{t.security}</p></div>}
              {t.insurance && <div className="file"><div className="n">Insurance</div><p style={{ margin: 0 }}>{t.insurance}</p></div>}
            </div>
          )}
          <p className="small mut" style={{ marginTop: 16 }}>
            Generated from {pack.input.documents.join(", ") || "the notice page"}. Always check the original documents before submitting.
          </p>
        </div>
      </section>
    </main>
  );
}
