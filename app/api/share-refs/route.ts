import { NextResponse } from "next/server";
import { authServer } from "@/lib/auth/server";
import { createRef } from "@/lib/shareStore";
import { cleanLabel } from "@/lib/shareViews";
import { loadPackRecord } from "@/lib/store";

export const runtime = "nodejs";

/** Creates a named share link for a pack: { packId, label } → { ref, label }. Signed-in only. */
export async function POST(req: Request) {
  if (!(await authServer.currentUserId())) return NextResponse.json({ error: "Sign in to use this." }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { packId?: unknown; label?: unknown } | null;
  const label = cleanLabel(body?.label);
  if (!label) return NextResponse.json({ error: "Say who the link is for." }, { status: 400 });
  const rec = typeof body?.packId === "string" ? await loadPackRecord(body.packId) : null;
  if (!rec?.shareToken) return NextResponse.json({ error: "Pack not found." }, { status: 404 });
  const r = await createRef(rec.shareToken, label);
  return NextResponse.json({ ref: r.ref, label: r.label });
}
