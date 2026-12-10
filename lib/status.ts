import { businessDaysBetween, label } from "./calendar";

/** Days left are business days, the same count the pack page shows. */
export interface ClosingInfo {
  closed: boolean;
  /** Business days left, or null if the closing date is unknown. */
  days: number | null;
  /** "Dec 22", or null if unknown. */
  day: string | null;
  /** 10 business days or fewer: shown in red. */
  soon: boolean;
}

export function closingInfo(iso: string | null, today: string): ClosingInfo {
  if (!iso) return { closed: false, days: null, day: null, soon: false };
  const day = label(iso).day;
  if (iso < today) return { closed: true, days: 0, day, soon: false };
  const days = businessDaysBetween(today, iso);
  return { closed: false, days, day, soon: days <= 10 };
}

export type StatusKind = "go" | "check" | "no";

/** One pill from the eligibility checks: any blocker rules the bid out, otherwise count what to check. */
export function packStatus(risks: string[]): { text: string; kind: StatusKind } {
  if (risks.includes("blocker")) return { text: "Can't bid", kind: "no" };
  const n = risks.filter((r) => r === "check").length;
  if (n > 0) return { text: `Needs checking · ${n}`, kind: "check" };
  return { text: "Ready to bid", kind: "go" };
}

/** Open packs, soonest closing first; unknown dates last. */
export function byClosing<T extends { closing_date: string | null }>(a: T, b: T): number {
  if (a.closing_date === b.closing_date) return 0;
  if (!a.closing_date) return 1;
  if (!b.closing_date) return -1;
  return a.closing_date < b.closing_date ? -1 : 1;
}

/** The verdict cut to about 12 words, so it stays one line. */
export function shortVerdict(v: string, max = 12): string {
  const words = v.trim().split(/\s+/);
  return words.length <= max ? v.trim() : `${words.slice(0, max).join(" ").replace(/[,;:.]$/, "")}…`;
}
