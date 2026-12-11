import { describe, expect, it } from "vitest";
import { buildCalendar } from "../lib/calendar";
import { calendarToIcs } from "../lib/ics";

describe("ics", () => {
  const steps = buildCalendar("2026-12-10", "2026-12-22", "2026-12-15");
  const ics = calendarToIcs(steps, { id: "abc", title: "First Aid, SK; MB", buyer: "CSC", closingTime: "14:00 EST", now: new Date("2026-12-10T12:00:00Z") });

  it("has one all-day event per step, ending the next day", () => {
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(steps.length);
    expect(ics).toContain("DTSTART;VALUE=DATE:20261222\r\nDTEND;VALUE=DATE:20261223");
  });
  it("escapes text, adds the closing time and reminds before key dates", () => {
    expect(ics).toContain("SUMMARY:First Aid\\, SK\; MB: Closing deadline. 14:00 EST.");
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(steps.filter((s) => s.key).length);
  });
  it("uses CRLF and folds long lines", () => {
    for (const l of ics.split("\r\n")) expect(Buffer.byteLength(l)).toBeLessThanOrEqual(75);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
});

import { verdictKind } from "../lib/status";
describe("verdict colour", () => {
  it("follows the first word, else the pack status", () => {
    expect(verdictKind("Check, if you can get DOS clearance", "no")).toBe("check");
    expect(verdictKind("Go, if insured", "check")).toBe("go");
    expect(verdictKind("No: Indigenous set-aside", "go")).toBe("no");
    expect(verdictKind("Nobody knows", "check")).toBe("check");
  });
});
