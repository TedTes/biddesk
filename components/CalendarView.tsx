"use client";

import { useState } from "react";

export interface CalStep {
  date: string; // YYYY-MM-DD
  text: string;
  key?: boolean;
}

const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const utc = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const iso = (d: Date) => d.toISOString().slice(0, 10);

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
 * Month calendar of the plan to closing. Dates with a step are coloured (red = key date);
 * clicking one shows what to do that day in the panel on the right.
 */
export default function CalendarView({ steps, today }: { steps: CalStep[]; today: string }) {
  const byDate = new Map<string, CalStep[]>();
  steps.forEach((s) => byDate.set(s.date, [...(byDate.get(s.date) ?? []), s]));
  const dates = [...byDate.keys()].sort();
  const [sel, setSel] = useState(dates.find((d) => d >= today) ?? dates[0]);
  const selSteps = byDate.get(sel) ?? [];
  const selDate = utc(sel);

  return (
    <div className="calwrap">
      <div className="calmonths">
        {months(steps).map((m) => {
          const lead = m.getUTCDay();
          const days = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0)).getUTCDate();
          const cells: (string | null)[] = [...Array(lead).fill(null)];
          for (let d = 1; d <= days; d++) cells.push(iso(new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), d))));
          return (
            <div className="calmonth" key={iso(m)}>
              <h3>{m.toLocaleDateString("en-CA", { month: "long", year: "numeric", timeZone: "UTC" })}</h3>
              <div className="calgrid" role="grid">
                {WEEK.map((w) => (
                  <span className="calwd" key={w} aria-hidden="true">{w.slice(0, 2)}</span>
                ))}
                {cells.map((c, i) => {
                  if (!c) return <span key={`e${i}`} />;
                  const s = byDate.get(c);
                  const n = Number(c.slice(8));
                  const cls = [
                    "calday",
                    s ? (s.some((x) => x.key) ? "key" : "step") : "",
                    c === today ? "today" : "",
                    c === sel ? "sel" : "",
                    c < today ? "past" : "",
                  ].filter(Boolean).join(" ");
                  return s ? (
                    <button type="button" key={c} className={cls} onClick={() => setSel(c)} aria-pressed={c === sel} aria-label={`${c}: ${s.map((x) => x.text).join(" ")}`}>
                      {n}
                    </button>
                  ) : (
                    <span key={c} className={cls}>{n}</span>
                  );
                })}
              </div>
            </div>
          );
        })}
        <p className="callegend small mut">
          <span><i className="lg key" /> Key date</span>
          <span><i className="lg step" /> Prep step</span>
          <span><i className="lg today" /> Today</span>
        </p>
      </div>

      <aside className="caldetail card" aria-live="polite" key={sel}>
        <span className="lbl mut">{selDate.toLocaleDateString("en-CA", { weekday: "long", timeZone: "UTC" })}</span>
        <p className={`cd-date${selSteps.some((x) => x.key) ? " key" : ""}`}>
          {selDate.toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" })}
        </p>
        {selSteps.map((s, i) => (
          <p className="cd-text" key={i}>{s.text}</p>
        ))}
        <div className="cd-nav">
          <button type="button" className="btn ghost" disabled={dates.indexOf(sel) <= 0} onClick={() => setSel(dates[dates.indexOf(sel) - 1])}>← Previous</button>
          <button type="button" className="btn ghost" disabled={dates.indexOf(sel) >= dates.length - 1} onClick={() => setSel(dates[dates.indexOf(sel) + 1])}>Next →</button>
        </div>
      </aside>
    </div>
  );
}
