"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface CalStep {
  date: string; // YYYY-MM-DD
  text: string;
  key?: boolean;
}

const WEEK = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const utc = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const isoOf = (d: Date) => d.toISOString().slice(0, 10);
const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => utc(iso).toLocaleDateString("en-CA", { ...o, timeZone: "UTC" });

/** Months (as their first day) from the first to the last step. */
function months(steps: CalStep[]): Date[] {
  const first = utc(steps[0].date);
  const last = utc(steps[steps.length - 1].date);
  const out: Date[] = [];
  const m = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1));
  while (m <= last) {
    out.push(new Date(m));
    m.setUTCMonth(m.getUTCMonth() + 1);
  }
  return out;
}

/**
 * Header calendar button. Opens a popover under the button (a bottom sheet on phones) with the
 * month grid, the dated steps and one "Add to my calendar" button that downloads the .ics.
 */
export default function CalendarPopover({ steps, today, icsHref }: { steps: CalStep[]; today: string; icsHref: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect();
    if (r) setPos({ top: r.bottom + 8, right: Math.max(8, window.innerWidth - r.right) });
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    btn.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    place();
    panel.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", place);
    };
  }, [open, place, close]);

  const byDate = new Map<string, CalStep[]>();
  steps.forEach((s) => byDate.set(s.date, [...(byDate.get(s.date) ?? []), s]));

  const sheet = (
    <div className="calpop-layer">
      <div className="calpop-back" onClick={close} aria-hidden="true" />
      <div
        ref={panel}
        className="calpop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="calpop-h"
        tabIndex={-1}
        style={pos ? ({ "--pop-top": `${pos.top}px`, "--pop-right": `${pos.right}px` } as React.CSSProperties) : undefined}
      >
        <div className="calpop-head">
          <h2 id="calpop-h">Bid dates</h2>
          <button type="button" className="iconbtn calpop-x" onClick={close} aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {months(steps).map((m) => {
          const lead = m.getUTCDay();
          const days = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0)).getUTCDate();
          const cells: (string | null)[] = Array(lead).fill(null);
          for (let d = 1; d <= days; d++) cells.push(isoOf(new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), d))));
          return (
            <div className="pmonth" key={isoOf(m)}>
              <h3>{m.toLocaleDateString("en-CA", { month: "long", year: "numeric", timeZone: "UTC" })}</h3>
              <div className="pgrid">
                {WEEK.map((w) => (
                  <span className="pwd" key={w} aria-hidden="true">{w}</span>
                ))}
                {cells.map((c, i) => {
                  if (!c) return <span key={`e${i}`} />;
                  const s = byDate.get(c);
                  const cls = ["pday", s ? (s.some((x) => x.key) ? "key" : "step") : "", c === today ? "today" : "", c < today ? "past" : ""].filter(Boolean).join(" ");
                  return (
                    <span key={c} className={cls} title={s?.map((x) => x.text).join(" ")}>
                      {Number(c.slice(8))}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
        <p className="plegend small mut" aria-hidden="true">
          <span><i className="lg key" /> Key date</span>
          <span><i className="lg step" /> Step</span>
          <span><i className="lg today" /> Today</span>
        </p>

        <ol className="psteps">
          {steps.map((s, i) => (
            <li key={i} className={s.key ? "key" : undefined}>
              <b>{s.date === today ? "Today" : fmt(s.date, { weekday: "short", month: "short", day: "numeric" })}</b>
              <span>{s.text}</span>
            </li>
          ))}
        </ol>

        <a className="btn calpop-add" href={icsHref} download onClick={() => setTimeout(close, 300)}>
          Add to my calendar
        </a>
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={btn}
        type="button"
        className="iconbtn"
        aria-label="Bid dates"
        data-tip="Bid dates"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 10h18M8 14h2M14 14h2M8 17h2" />
        </svg>
      </button>
      {open && createPortal(sheet, document.body)}
    </>
  );
}
