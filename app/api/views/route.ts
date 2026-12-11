import { authServer } from "@/lib/auth/server";
import { recordView, refFor } from "@/lib/shareStore";
import { isBot, REF, VISITOR } from "@/lib/shareViews";
import { loadPackByToken } from "@/lib/store";

export const runtime = "nodejs";

const done = () => new Response(null, { status: 204 });

/**
 * A view of a shared pack, reported by the page's script once it has been on screen for a
 * moment: { token, ref?, visitor }. Signed-in users, bots and repeat views within the hour are
 * not counted. Always answers 204 so the page learns nothing either way.
 */
export async function POST(req: Request) {
  try {
    const ua = req.headers.get("user-agent") ?? "";
    if (isBot(ua)) return done();
    const body = (await req.json().catch(() => null)) as { token?: unknown; ref?: unknown; visitor?: unknown } | null;
    const token = typeof body?.token === "string" ? body.token : "";
    const visitor = typeof body?.visitor === "string" && VISITOR.test(body.visitor) ? body.visitor : null;
    if (!token || !visitor || !(await loadPackByToken(token))) return done();
    if (await authServer.currentUserId().catch(() => null)) return done();
    const ref = typeof body?.ref === "string" && REF.test(body.ref) ? await refFor(token, body.ref) : null;
    const h = req.headers;
    await recordView({
      token,
      ref,
      visitor,
      ua: ua.slice(0, 400),
      country: h.get("x-vercel-ip-country"),
      region: h.get("x-vercel-ip-country-region"),
      city: h.get("x-vercel-ip-city"),
    });
  } catch (e) {
    console.error("share view", e);
  }
  return done();
}
