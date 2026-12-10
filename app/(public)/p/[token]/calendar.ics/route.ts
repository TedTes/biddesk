import { buildCalendar, todayToronto } from "@/lib/calendar";
import { calendarToIcs } from "@/lib/ics";
import { loadPackByToken } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The pack's dates as an .ics file. Public, like the share page it sits under. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const pack = await loadPackByToken(token);
  if (!pack) return new Response("Not found", { status: 404 });
  const t = pack.tender;
  const steps = buildCalendar(todayToronto(), t.closing_date, t.questions_deadline);
  if (steps.length === 0) return new Response("This tender has no clear closing date.", { status: 404 });
  const ics = calendarToIcs(steps, {
    id: pack.id,
    title: t.title,
    buyer: t.buyer,
    closingTime: t.closing_time,
    url: `${new URL(req.url).origin}/p/${token}`,
  });
  const name = (t.solicitation_number || pack.id).replace(/[^A-Za-z0-9._-]+/g, "-");
  return new Response(ics, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="bid-dates-${name}.ics"`,
      "cache-control": "no-store",
    },
  });
}
