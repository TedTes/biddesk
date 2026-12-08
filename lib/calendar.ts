/** Date helpers work on plain YYYY-MM-DD strings in local calendar terms (no time zones). */

export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function isWeekend(d: Date): boolean {
  const w = d.getUTCDay();
  return w === 0 || w === 6;
}

export function addBusinessDays(iso: string, n: number): string {
  const d = parseDate(iso);
  const step = n >= 0 ? 1 : -1;
  let left = Math.abs(n);
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + step);
    if (!isWeekend(d)) left--;
  }
  return fmt(d);
}

export function businessDaysBetween(fromIso: string, toIso: string): number {
  const a = parseDate(fromIso);
  const b = parseDate(toIso);
  let n = 0;
  const d = new Date(a);
  while (d < b) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (!isWeekend(d)) n++;
  }
  return n;
}

export function label(iso: string): { day: string; weekday: string } {
  const d = parseDate(iso);
  return {
    day: d.toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" }),
    weekday: d.toLocaleDateString("en-CA", { weekday: "short", timeZone: "UTC" }),
  };
}

export interface CalendarStep {
  date: string;
  text: string;
  key?: boolean;
}

/**
 * Builds a working-back plan from today to closing.
 * Returns an empty list if the closing date is unknown, and a single "closed" step if it has passed.
 */
export function buildCalendar(todayIso: string, closing: string | null, questions: string | null): CalendarStep[] {
  if (!closing) return [];
  if (closing < todayIso) return [{ date: closing, text: "This tender has closed.", key: true }];
  const steps: CalendarStep[] = [];
  const span = businessDaysBetween(todayIso, closing);
  const submit = span >= 2 ? addBusinessDays(closing, -1) : closing;
  const start = isWeekend(parseDate(todayIso)) ? addBusinessDays(todayIso, 1) : todayIso;
  steps.push({ date: start, text: "Start anything slow: security screening, insurance letter, certificates that need renewing." });
  if (span >= 6) steps.push({ date: addBusinessDays(todayIso, 2), text: "Collect certificates, résumés and past contract details for each requirement." });
  if (questions && questions >= todayIso && questions < closing)
    steps.push({ date: questions, text: "Last day to send questions to the contracting authority.", key: true });
  if (span >= 4) steps.push({ date: addBusinessDays(closing, -3), text: "Set final pricing. Assemble every file and run the final check." });
  steps.push({ date: submit, text: submit === closing ? "Closing day. Submit as early as possible." : "Submit, a day before the deadline.", key: true });
  if (submit !== closing) steps.push({ date: closing, text: "Closing deadline.", key: true });
  const seen = new Set<string>();
  return steps
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .filter((s) => {
      const k = s.date + s.text;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

/** Today's date in Toronto, as YYYY-MM-DD. */
export function todayToronto(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
