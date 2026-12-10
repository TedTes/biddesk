import type { CalendarStep } from "./calendar";

/** RFC 5545 text: escape backslash, semicolon, comma and newlines. */
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Lines over 75 octets continue on the next line after a space. */
function fold(line: string): string {
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
    }
    cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

const ymd = (iso: string) => iso.replace(/-/g, "");

/**
 * The pack's calendar steps as all-day events, one per step.
 * Key dates (questions, submit, closing) get a reminder the morning before.
 */
export function calendarToIcs(
  steps: CalendarStep[],
  o: { id: string; title: string; buyer: string; closingTime?: string | null; url?: string; now?: Date },
): string {
  const stamp = (o.now ?? new Date()).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BidDesk//Bid calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${esc(`Bid: ${o.title}`)}`];
  steps.forEach((s, i) => {
    const closing = s.text === "Closing deadline." || s.text.startsWith("Closing day.");
    const what = closing && o.closingTime ? `${s.text} ${o.closingTime}.` : s.text;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${o.id}-${ymd(s.date)}-${i}@getbiddesk.ca`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(s.date)}`,
      // All-day events end the next day (exclusive).
      `DTEND;VALUE=DATE:${ymd(nextDay(s.date))}`,
      `SUMMARY:${esc(`${o.title}: ${what}`)}`,
      `DESCRIPTION:${esc([what, o.buyer, o.url].filter(Boolean).join("\n"))}`,
      "TRANSP:TRANSPARENT",
    );
    if (s.key) lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(what)}`, "TRIGGER:-PT15H", "END:VALARM");
    lines.push("END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

function nextDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}
